import { useEffect, useRef, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

// Types for AI Monitoring
export interface MonitoringSession {
  sessionId: string;
  videoId?: string;
  quizId?: string;
  isExam: boolean;
}

export interface MonitoringState {
  isMonitoring: boolean;
  gazeAway: {
    isAway: boolean;
    awaySince: number | null;
    totalAwayTime: number;
    violationCount: number;
  };
  emotion: {
    current: string;
    confidence: number;
    dominant: string;
    history: { timestamp: number; emotion: string; confidence: number }[];
  };
  engagement: {
    score: number;
    history: { timestamp: number; score: number }[];
    average: number;
  };
  personCount: {
    count: number;
    violationCount: number;
    lastViolation: number | null;
  };
  phoneDetection: {
    detected: boolean;
    detectionCount: number;
    lastDetection: number | null;
  };
  ban: {
    isBanned: boolean;
    banType?: string;
    banEndAt?: Date;
    banReason?: string;
    timeRemaining?: number;
  } | null;
}

export interface MonitoringAlert {
  id: string;
  type: 'gaze_away' | 'multiple_persons' | 'phone_detected' | 'emotion_anomaly' | 'low_engagement' | 'exam_violation';
  severity: 'warning' | 'critical' | 'ban_triggered';
  message: string;
  timestamp: number;
}

// Configuration constants
const GAZE_AWAY_THRESHOLD = 5000; // 5 seconds
const GAZE_AWAY_BAN_DURATION = 5; // 5 minutes
const PHONE_BAN_DURATION = 30; // 30 minutes
const PERSON_VIOLATION_THRESHOLD = 3; // After 3 warnings
const PERSON_VIOLATION_BAN_DURATION = 300; // 5 hours
const EXAM_PHONE_BAN_DURATION = 30; // 30 minutes
const EMOTION_SNAPSHOT_INTERVAL = 60000; // 1 minute
const ENGAGEMENT_UPDATE_INTERVAL = 10000; // 10 seconds
const LOG_FLUSH_INTERVAL = 30000; // 30 seconds

export function useAIMonitoring(session: MonitoringSession | null) {
  const { user } = useAuth();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  
  // MediaPipe refs
  const faceMeshRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);
  
  // Session data refs
  const sessionDataRef = useRef({
    gazeAwayStart: null as number | null,
    gazeAwayTotal: 0,
    gazeAwayViolations: 0,
    emotionSnapshots: [] as { timestamp: number; emotion: string; confidence: number }[],
    engagementScores: [] as { timestamp: number; score: number }[],
    personViolations: 0,
    phoneDetections: 0,
    lastLogFlush: Date.now(),
    lastEmotionSnapshot: Date.now(),
    lastEngagementUpdate: Date.now(),
  });
  
  const [state, setState] = useState<MonitoringState>({
    isMonitoring: false,
    gazeAway: {
      isAway: false,
      awaySince: null,
      totalAwayTime: 0,
      violationCount: 0,
    },
    emotion: {
      current: 'neutral',
      confidence: 0,
      dominant: 'neutral',
      history: [],
    },
    engagement: {
      score: 50,
      history: [],
      average: 50,
    },
    personCount: {
      count: 1,
      violationCount: 0,
      lastViolation: null,
    },
    phoneDetection: {
      detected: false,
      detectionCount: 0,
      lastDetection: null,
    },
    ban: null,
  });
  
  const [alerts, setAlerts] = useState<MonitoringAlert[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Check if user is banned
  const checkBanStatus = useCallback(async () => {
    if (!user) return;
    
    try {
      const { data, error } = await supabase
        .rpc('is_user_banned', { p_user_id: user.id });
      
      if (error) throw error;
      
      if (data && data[0]?.is_banned) {
        setState(prev => ({
          ...prev,
          ban: {
            isBanned: true,
            banType: data[0].ban_type,
            banEndAt: new Date(data[0].ban_end_at),
            banReason: data[0].ban_reason,
            timeRemaining: Math.max(0, Math.floor(data[0].time_remaining_minutes || 0)),
          },
        }));
        return true;
      }
      
      setState(prev => ({ ...prev, ban: null }));
      return false;
    } catch (err) {
      console.error('Error checking ban status:', err);
      return false;
    }
  }, [user]);

  // Initialize MediaPipe Face Mesh
  const initializeFaceMesh = useCallback(async () => {
    try {
      // Dynamically import MediaPipe
      const { FaceMesh } = await import('@mediapipe/face_mesh');
      const { Camera } = await import('@mediapipe/camera_utils');
      
      faceMeshRef.current = new FaceMesh({
        locateFile: (file) => {
          return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
        },
      });
      
      faceMeshRef.current.setOptions({
        maxNumFaces: 2, // Detect up to 2 faces for person count violation
        refineLandmarks: true,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      
      faceMeshRef.current.onResults(onFaceMeshResults);
      
      return true;
    } catch (err) {
      console.error('Failed to initialize Face Mesh:', err);
      setError('Failed to initialize AI monitoring. Please allow camera access.');
      return false;
    }
  }, []);

  // Handle Face Mesh results
  const onFaceMeshResults = useCallback((results: any) => {
    const now = Date.now();
    const sessionData = sessionDataRef.current;
    
    // Person count detection
    const faceCount = results.multiFaceLandmarks?.length || 0;
    
    // Update person count state
    setState(prev => {
      const newState = { ...prev };
      
      // Person count violation (multiple people detected)
      if (faceCount > 1) {
        if (!newState.personCount.lastViolation || now - newState.personCount.lastViolation > 3000) {
          newState.personCount.violationCount++;
          newState.personCount.lastViolation = now;
          
          // Trigger violation alert
          handleViolation('multiple_persons', faceCount);
        }
      }
      
      newState.personCount.count = faceCount;
      
      // Gaze tracking (if face detected)
      if (faceCount > 0 && results.multiFaceLandmarks[0]) {
        const landmarks = results.multiFaceLandmarks[0];
        const gazeOnScreen = detectGaze(landmarks);
        
        if (!gazeOnScreen) {
          if (!newState.gazeAway.isAway) {
            newState.gazeAway.isAway = true;
            newState.gazeAway.awaySince = now;
            sessionData.gazeAwayStart = now;
          } else if (newState.gazeAway.awaySince) {
            const awayDuration = now - newState.gazeAway.awaySince;
            newState.gazeAway.totalAwayTime = awayDuration;
            
            // Check for 5 second threshold
            if (awayDuration >= GAZE_AWAY_THRESHOLD && !newState.gazeAway.isAway) {
              // Will trigger pause in the video player
            }
          }
        } else {
          if (newState.gazeAway.isAway) {
            // Calculate away time
            const awayTime = newState.gazeAway.awaySince ? now - newState.gazeAway.awaySince : 0;
            sessionData.gazeAwayTotal += awayTime;
            
            // Check for gaze away violation (5+ seconds)
            if (awayTime >= GAZE_AWAY_THRESHOLD) {
              newState.gazeAway.violationCount++;
              sessionData.gazeAwayViolations++;
              
              // Trigger alert
              handleViolation('gaze_away', awayTime);
            }
            
            newState.gazeAway.isAway = false;
            newState.gazeAway.awaySince = null;
            newState.gazeAway.totalAwayTime = 0;
            sessionData.gazeAwayStart = null;
          }
        }
      }
      
      // Emotion detection (simplified based on face landmarks)
      if (faceCount > 0 && now - sessionData.lastEmotionSnapshot >= EMOTION_SNAPSHOT_INTERVAL) {
        const emotion = detectEmotion(results.multiFaceLandmarks[0]);
        const confidence = 0.7; // Simplified confidence
        
        newState.emotion.current = emotion;
        newState.emotion.confidence = confidence;
        newState.emotion.history.push({ timestamp: now, emotion, confidence });
        
        // Keep only last 100 snapshots
        if (newState.emotion.history.length > 100) {
          newState.emotion.history.shift();
        }
        
        // Calculate dominant emotion
        const emotionCounts: Record<string, number> = {};
        newState.emotion.history.forEach(s => {
          emotionCounts[s.emotion] = (emotionCounts[s.emotion] || 0) + 1;
        });
        newState.emotion.dominant = Object.entries(emotionCounts)
          .sort((a, b) => b[1] - a[1])[0]?.[0] || 'neutral';
        
        sessionData.emotionSnapshots.push({ timestamp: now, emotion, confidence });
        sessionData.lastEmotionSnapshot = now;
        
        // Send to Supabase
        saveEmotionSnapshot(emotion, confidence);
      }
      
      // Engagement calculation
      if (now - sessionData.lastEngagementUpdate >= ENGAGEMENT_UPDATE_INTERVAL) {
        const engagement = calculateEngagement(newState, results);
        newState.engagement.score = engagement;
        newState.engagement.history.push({ timestamp: now, score: engagement });
        
        // Keep only last 50 scores
        if (newState.engagement.history.length > 50) {
          newState.engagement.history.shift();
        }
        
        // Calculate average
        const avg = newState.engagement.history.reduce((sum, h) => sum + h.score, 0) / newState.engagement.history.length;
        newState.engagement.average = Math.round(avg);
        
        sessionData.engagementScores.push({ timestamp: now, score: engagement });
        sessionData.lastEngagementUpdate = now;
      }
      
      // Periodic log flush to Supabase
      if (now - sessionData.lastLogFlush >= LOG_FLUSH_INTERVAL) {
        flushLogsToSupabase();
        sessionData.lastLogFlush = now;
      }
      
      return newState;
    });
  }, [session]);

  // Simplified gaze detection
  const detectGaze = (landmarks: any[]): boolean => {
    if (!landmarks || landmarks.length < 468) return true;
    
    // Check eye landmarks (simplified)
    // Landmarks 33 and 263 are roughly eye centers
    const leftEye = landmarks[33];
    const rightEye = landmarks[263];
    
    // Check if eyes are looking at screen (simplified check)
    // In a real implementation, you'd use more sophisticated gaze estimation
    if (leftEye && rightEye) {
      const eyeDistance = Math.abs(leftEye.x - rightEye.x);
      // If eyes are detected with reasonable distance, assume gaze is on screen
      return eyeDistance > 0.05 && eyeDistance < 0.3;
    }
    
    return false;
  };

  // Simplified emotion detection
  const detectEmotion = (landmarks: any[]): string => {
    if (!landmarks || landmarks.length < 468) return 'neutral';
    
    // Simplified emotion detection based on facial landmarks
    // In production, you'd use a trained emotion recognition model
    
    // Check mouth shape (landmarks around mouth)
    const mouthTop = landmarks[13];
    const mouthBottom = landmarks[14];
    const mouthLeft = landmarks[308];
    const mouthRight = landmarks[78];
    
    if (mouthTop && mouthBottom && mouthLeft && mouthRight) {
      const mouthHeight = Math.abs(mouthTop.y - mouthBottom.y);
      const mouthWidth = Math.abs(mouthLeft.x - mouthRight.x);
      const ratio = mouthHeight / mouthWidth;
      
      // Very simplified logic
      if (ratio > 0.5) return 'surprised';
      if (ratio < 0.2) return 'focused';
    }
    
    // Check eyebrow position for confusion/boredom
    const leftEyebrow = landmarks[105];
    const rightEyebrow = landmarks[334];
    const leftEye = landmarks[33];
    const rightEye = landmarks[263];
    
    if (leftEyebrow && leftEye && rightEyebrow && rightEye) {
      const leftBrowEyeDist = Math.abs(leftEyebrow.y - leftEye.y);
      const rightBrowEyeDist = Math.abs(rightEyebrow.y - rightEye.y);
      const avgDist = (leftBrowEyeDist + rightBrowEyeDist) / 2;
      
      if (avgDist > 0.08) return 'confused';
      if (avgDist < 0.03) return 'bored';
    }
    
    return 'neutral';
  };

  // Calculate engagement score (0-100)
  const calculateEngagement = (currentState: MonitoringState, results: any): number => {
    let score = 50; // Base score
    
    // Face detection bonus
    if (results.multiFaceLandmarks?.length === 1) {
      score += 20;
    }
    
    // Gaze on screen bonus
    if (!currentState.gazeAway.isAway) {
      score += 15;
    }
    
    // Emotion factor
    const positiveEmotions = ['focused', 'happy', 'surprised'];
    const negativeEmotions = ['bored', 'confused'];
    
    if (positiveEmotions.includes(currentState.emotion.current)) {
      score += 15;
    } else if (negativeEmotions.includes(currentState.emotion.current)) {
      score -= 20;
    }
    
    // Clamp to 0-100
    return Math.max(0, Math.min(100, score));
  };

  // Handle violations
  const handleViolation = useCallback(async (type: string, value: any) => {
    if (!user || !session) return;
    
    const now = Date.now();
    let severity: 'warning' | 'critical' | 'ban_triggered' = 'warning';
    let message = '';
    let shouldBan = false;
    let banDuration = 0;
    let banType = '';
    let banReason = '';
    
    switch (type) {
      case 'gaze_away':
        severity = 'warning';
        message = `Your eye moved away from screen for ${Math.round(value / 1000)} second(s). Video paused.`;
        shouldBan = true;
        banDuration = GAZE_AWAY_BAN_DURATION;
        banType = 'video_gaze_away';
        banReason = 'Gaze away from screen for more than 5 seconds';
        break;
        
      case 'multiple_persons':
        severity = 'critical';
        message = `${value} person(s) detected in front of camera. Please ensure you are alone.`;
        
        // Check if this is a repeat violation
        const violations = sessionDataRef.current.personViolations;
        if (violations >= PERSON_VIOLATION_THRESHOLD) {
          shouldBan = true;
          banDuration = PERSON_VIOLATION_BAN_DURATION;
          banType = 'multiple_persons_repeat';
          banReason = 'Multiple persons detected repeatedly (3+ violations)';
          severity = 'ban_triggered';
          message = 'Your account has been banned for 5 hours due to repeated multiple person violations.';
        }
        sessionDataRef.current.personViolations++;
        break;
        
      case 'phone_detected':
        if (session.isExam) {
          severity = 'critical';
          message = 'External phone detected! This is a serious exam violation.';
          
          // Check repeat exam phone violations
          const phoneViolations = sessionDataRef.current.phoneDetections;
          if (phoneViolations >= 1) {
            shouldBan = true;
            banDuration = 0; // Permanent
            banType = 'exam_phone_repeat';
            banReason = 'Repeated phone usage during exam';
            severity = 'ban_triggered';
            message = 'Permanently banned due to repeated phone usage during exam.';
          } else {
            shouldBan = true;
            banDuration = EXAM_PHONE_BAN_DURATION;
            banType = 'exam_phone_detected';
            banReason = 'External phone detected during exam';
          }
        } else {
          severity = 'warning';
          message = 'External device detected. Please focus on the content.';
        }
        sessionDataRef.current.phoneDetections++;
        break;
    }
    
    // Add alert
    const alert: MonitoringAlert = {
      id: `${now}-${type}`,
      type: type as any,
      severity,
      message,
      timestamp: now,
    };
    
    setAlerts(prev => [...prev, alert]);
    
    // Save alert to Supabase
    try {
      await supabase.from('ai_monitoring_alerts').insert({
        user_id: user.id,
        session_id: session.sessionId,
        alert_type: type,
        severity,
        message,
        metadata: { value, session_type: session.isExam ? 'exam' : 'video' },
      });
    } catch (err) {
      console.error('Failed to save alert:', err);
    }
    
    // Trigger ban if needed
    if (shouldBan) {
      await triggerBan(banType, banDuration, banReason);
    }
  }, [user, session]);

  // Trigger ban
  const triggerBan = useCallback(async (banType: string, duration: number, reason: string) => {
    if (!user) return;
    
    try {
      const banEndAt = duration === 0 ? null : new Date(Date.now() + duration * 60000);
      
      await supabase.from('user_violation_bans').insert({
        user_id: user.id,
        ban_type: banType,
        ban_duration_minutes: duration,
        ban_end_at: banEndAt,
        ban_reason: reason,
        is_active: true,
      });
      
      // Update local state
      setState(prev => ({
        ...prev,
        ban: {
          isBanned: true,
          banType,
          banEndAt: banEndAt || undefined,
          banReason: reason,
          timeRemaining: duration,
        },
      }));
    } catch (err) {
      console.error('Failed to trigger ban:', err);
    }
  }, [user]);

  // Save emotion snapshot
  const saveEmotionSnapshot = useCallback(async (emotion: string, confidence: number) => {
    if (!user || !session) return;
    
    // Silent save - no UI feedback
    try {
      await supabase.from('ai_monitoring_logs').upsert({
        user_id: user.id,
        session_id: session.sessionId,
        video_id: session.videoId,
        quiz_id: session.quizId,
        emotion_snapshots: sessionDataRef.current.emotionSnapshots,
        dominant_emotion: emotion,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id,session_id' });
    } catch (err) {
      // Silent fail - students shouldn't see this
      console.error('Failed to save emotion:', err);
    }
  }, [user, session]);

  // Flush logs to Supabase
  const flushLogsToSupabase = useCallback(async () => {
    if (!user || !session) return;
    
    const data = sessionDataRef.current;
    
    try {
      await supabase.from('ai_monitoring_logs').upsert({
        user_id: user.id,
        session_id: session.sessionId,
        video_id: session.videoId,
        quiz_id: session.quizId,
        gaze_away_count: data.gazeAwayViolations,
        gaze_away_total_seconds: Math.floor(data.gazeAwayTotal / 1000),
        emotion_snapshots: data.emotionSnapshots,
        engagement_score: state.engagement.average,
        engagement_history: data.engagementScores,
        person_count_violations: data.personViolations,
        phone_detected_count: data.phoneDetections,
        is_exam_session: session.isExam,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id,session_id' });
    } catch (err) {
      console.error('Failed to flush logs:', err);
    }
  }, [user, session, state.engagement.average]);

  // Start monitoring
  const startMonitoring = useCallback(async (videoElement: HTMLVideoElement) => {
    if (!user || !session) {
      setError('No active session');
      return false;
    }
    
    // Check ban status first
    const isBanned = await checkBanStatus();
    if (isBanned) {
      return false;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      // Request camera access
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
        audio: false,
      });
      
      streamRef.current = stream;
      
      // Initialize MediaPipe
      const initialized = await initializeFaceMesh();
      if (!initialized) {
        throw new Error('Failed to initialize face detection');
      }
      
      // Create camera
      const { Camera } = await import('@mediapipe/camera_utils');
      const video = document.createElement('video');
      video.srcObject = stream;
      
      cameraRef.current = new Camera(video, {
        onFrame: async () => {
          await faceMeshRef.current?.send({ image: video });
        },
        width: 640,
        height: 480,
      });
      
      await cameraRef.current.start();
      
      // Create initial log entry
      await supabase.from('ai_monitoring_logs').insert({
        user_id: user.id,
        session_id: session.sessionId,
        video_id: session.videoId,
        quiz_id: session.quizId,
        is_exam_session: session.isExam,
        session_start_at: new Date().toISOString(),
      });
      
      setState(prev => ({ ...prev, isMonitoring: true }));
      setIsLoading(false);
      
      return true;
    } catch (err: any) {
      console.error('Failed to start monitoring:', err);
      setError(err.message || 'Failed to start monitoring');
      setIsLoading(false);
      return false;
    }
  }, [user, session, checkBanStatus, initializeFaceMesh]);

  // Stop monitoring
  const stopMonitoring = useCallback(async (completed: boolean = false) => {
    // Stop camera
    if (cameraRef.current) {
      await cameraRef.current.stop();
      cameraRef.current = null;
    }
    
    // Stop stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    
    // Cancel animation frame
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    
    // Final log flush
    await flushLogsToSupabase();
    
    // Mark session as completed
    if (user && session && completed) {
      try {
        await supabase.from('ai_monitoring_logs').update({
          is_completed: true,
          session_end_at: new Date().toISOString(),
          session_duration_seconds: Math.floor((Date.now() - sessionDataRef.current.lastLogFlush) / 1000),
        }).eq('session_id', session.sessionId);
        
        // Generate engagement report for videos
        if (session.videoId) {
          await generateEngagementReport();
        }
      } catch (err) {
        console.error('Failed to complete session:', err);
      }
    }
    
    setState(prev => ({ ...prev, isMonitoring: false }));
  }, [user, session, flushLogsToSupabase]);

  // Generate engagement report for teacher
  const generateEngagementReport = useCallback(async () => {
    if (!user || !session?.videoId) return;
    
    const data = sessionDataRef.current;
    
    try {
      await supabase.from('video_engagement_reports').insert({
        video_id: session.videoId,
        user_id: user.id,
        session_id: session.sessionId,
        total_watch_time_seconds: Math.floor(data.gazeAwayTotal / 1000),
        actual_watch_time_seconds: Math.floor((Date.now() - data.lastLogFlush) / 1000) - Math.floor(data.gazeAwayTotal / 1000),
        average_engagement_score: state.engagement.average,
        max_engagement_score: Math.max(...state.engagement.history.map(h => h.score), 0),
        min_engagement_score: Math.min(...state.engagement.history.map(h => h.score), 100),
        dominant_emotion: state.emotion.dominant,
        emotion_breakdown: data.emotionSnapshots.reduce((acc: any, s: any) => {
          acc[s.emotion] = (acc[s.emotion] || 0) + 1;
          return acc;
        }, {}),
        gaze_away_incidents: data.gazeAwayViolations,
        total_gaze_away_seconds: Math.floor(data.gazeAwayTotal / 1000),
        violations_count: data.personViolations + data.phoneDetections,
        is_processed: true,
        processed_at: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Failed to generate report:', err);
    }
  }, [user, session, state.engagement, state.emotion.dominant]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopMonitoring(false);
    };
  }, [stopMonitoring]);

  // Check ban status periodically
  useEffect(() => {
    if (!user) return;
    
    const interval = setInterval(checkBanStatus, 30000); // Check every 30 seconds
    return () => clearInterval(interval);
  }, [user, checkBanStatus]);

  return {
    state,
    alerts,
    error,
    isLoading,
    startMonitoring,
    stopMonitoring,
    checkBanStatus,
    clearAlerts: () => setAlerts([]),
  };
}

export default useAIMonitoring;
