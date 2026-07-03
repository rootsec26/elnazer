import React, { useEffect, useRef, useState, useCallback } from 'react';
import { AlertCircle, Eye, Users, Smartphone, Ban, AlertTriangle, Play, Pause } from 'lucide-react';
import { useAIMonitoring, MonitoringAlert } from '../../hooks/useAIMonitoring';
import { Button } from '../ui';

interface AIMonitoredVideoPlayerProps {
  videoUrl: string;
  videoId: string;
  courseId?: string;
  title?: string;
  thumbnailUrl?: string;
  onComplete?: () => void;
  onProgress?: (progress: number) => void;
  isExam?: boolean;
  isEnrolled?: boolean;
}

export const AIMonitoredVideoPlayer: React.FC<AIMonitoredVideoPlayerProps> = ({
  videoUrl,
  videoId,
  courseId,
  title,
  thumbnailUrl,
  onComplete,
  onProgress,
  isExam = false,
  isEnrolled = true,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [sessionId] = useState(() => `video-${videoId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showGazeWarning, setShowGazeWarning] = useState(false);
  const [gazeAwayUntil, setGazeAwayUntil] = useState<number | null>(null);
  const [dismissedAlerts, setDismissedAlerts] = useState<Set<string>>(new Set());
  
  const { state, alerts, error, isLoading, startMonitoring, stopMonitoring } = useAIMonitoring(
    isEnrolled ? {
      sessionId,
      videoId,
      isExam,
    } : null
  );

  // Start monitoring when video starts playing
  const handlePlay = useCallback(async () => {
    if (!isEnrolled) return;
    
    // Check if banned
    if (state.ban?.isBanned) {
      return;
    }
    
    if (!state.isMonitoring) {
      const started = await startMonitoring(videoRef.current!);
      if (started) {
        setIsPlaying(true);
      }
    } else {
      setIsPlaying(true);
    }
  }, [isEnrolled, state.ban, state.isMonitoring, startMonitoring, videoId]);

  // Stop monitoring when video pauses/ends
  const handlePause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const handleEnded = useCallback(async () => {
    setIsPlaying(false);
    await stopMonitoring(true);
    onComplete?.();
  }, [stopMonitoring, onComplete]);

  // Gaze away detection - auto pause
  useEffect(() => {
    if (!state.gazeAway.isAway || !isPlaying) {
      setShowGazeWarning(false);
      return;
    }
    
    // Show warning after 3 seconds
    const warningTimer = setTimeout(() => {
      if (state.gazeAway.isAway) {
        setShowGazeWarning(true);
      }
    }, 3000);
    
    // Auto pause after 5 seconds
    const pauseTimer = setTimeout(() => {
      if (state.gazeAway.isAway && videoRef.current) {
        videoRef.current.pause();
        setIsPlaying(false);
        setShowGazeWarning(false);
        
        // Set gaze away ban (5 minutes)
        setGazeAwayUntil(Date.now() + 5 * 60 * 1000);
      }
    }, 5000);
    
    return () => {
      clearTimeout(warningTimer);
      clearTimeout(pauseTimer);
    };
  }, [state.gazeAway.isAway, isPlaying]);

  // Check if gaze away ban is still active
  useEffect(() => {
    if (!gazeAwayUntil) return;
    
    const timer = setInterval(() => {
      if (Date.now() >= gazeAwayUntil) {
        setGazeAwayUntil(null);
      }
    }, 1000);
    
    return () => clearInterval(timer);
  }, [gazeAwayUntil]);

  // Progress tracking
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isPlaying) return;
    
    const handleTimeUpdate = () => {
      const progress = (video.currentTime / video.duration) * 100;
      onProgress?.(progress);
    };
    
    video.addEventListener('timeupdate', handleTimeUpdate);
    return () => video.removeEventListener('timeupdate', handleTimeUpdate);
  }, [isPlaying, onProgress]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopMonitoring(false);
    };
  }, [stopMonitoring]);

  // Dismiss alert
  const dismissAlert = (alertId: string) => {
    setDismissedAlerts(prev => new Set(prev).add(alertId));
  };

  // Format time remaining
  const formatTimeRemaining = (ms: number) => {
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  // If user is banned
  if (state.ban?.isBanned) {
    return (
      <div className="w-full aspect-video bg-gray-900 rounded-lg flex items-center justify-center">
        <div className="text-center p-8 max-w-md">
          <Ban className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">Account Banned</h3>
          <p className="text-gray-400 mb-4">{state.ban.banReason}</p>
          {state.ban.timeRemaining && state.ban.timeRemaining > 0 ? (
            <p className="text-red-400 font-mono text-lg">
              Time Remaining: {formatTimeRemaining(state.ban.timeRemaining * 60000)}
            </p>
          ) : state.ban.timeRemaining === 0 ? (
            <p className="text-red-500 font-bold">Permanent Ban</p>
          ) : null}
        </div>
      </div>
    );
  }

  // If gaze away ban is active
  if (gazeAwayUntil && Date.now() < gazeAwayUntil) {
    return (
      <div className="w-full aspect-video bg-gray-900 rounded-lg flex items-center justify-center">
        <div className="text-center p-8 max-w-md">
          <Eye className="w-16 h-16 text-amber-500 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">Video Paused</h3>
          <p className="text-gray-400 mb-4">
            Your eye moved away from the screen for more than 5 seconds. You will not be able to watch this video for 5 minutes.
          </p>
          <p className="text-amber-400 font-mono text-lg">
            Time Remaining: {formatTimeRemaining(gazeAwayUntil - Date.now())}
          </p>
        </div>
      </div>
    );
  }

  // If not enrolled, show simple video player without monitoring
  if (!isEnrolled) {
    return (
      <div className="relative w-full aspect-video bg-black rounded-lg overflow-hidden">
        <video
          ref={videoRef}
          src={videoUrl}
          poster={thumbnailUrl}
          controls
          className="w-full h-full"
          onEnded={onComplete}
        />
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Video Player */}
      <div className="relative w-full aspect-video bg-black rounded-lg overflow-hidden">
        <video
          ref={videoRef}
          src={videoUrl}
          poster={thumbnailUrl}
          className="w-full h-full"
          onPlay={handlePlay}
          onPause={handlePause}
          onEnded={handleEnded}
          controls={!showGazeWarning}
          playsInline
        />
        
        {/* Gaze Warning Overlay */}
        {showGazeWarning && (
          <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-20">
            <div className="text-center">
              <Eye className="w-16 h-16 text-amber-500 mx-auto mb-4 animate-pulse" />
              <p className="text-white text-xl font-bold mb-2">Your eye moved away from the screen!</p>
              <p className="text-gray-400">Video will pause in 2 seconds...</p>
            </div>
          </div>
        )}
        
        {/* Loading State */}
        {isLoading && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-10">
            <div className="text-center">
              <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-white">Initializing monitoring system...</p>
            </div>
          </div>
        )}
        
        {/* Error State */}
        {error && (
          <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-30">
            <div className="text-center p-6 max-w-md">
              <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <p className="text-white mb-4">{error}</p>
              <Button onClick={() => window.location.reload()} variant="outline">
                Try Again
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Monitoring Status Bar */}
      {state.isMonitoring && !state.ban?.isBanned && (
        <div className="mt-3 flex items-center justify-between bg-gray-800 rounded-lg p-3">
          <div className="flex items-center gap-4">
            {/* Gaze Status */}
            <div className={`flex items-center gap-2 ${state.gazeAway.isAway ? 'text-red-400' : 'text-green-400'}`}>
              <Eye className="w-4 h-4" />
              <span className="text-sm">
                {state.gazeAway.isAway ? 'Eye away' : 'Eye on screen'}
              </span>
            </div>
            
            {/* Person Count */}
            <div className={`flex items-center gap-2 ${state.personCount.count > 1 ? 'text-red-400' : 'text-green-400'}`}>
              <Users className="w-4 h-4" />
              <span className="text-sm">{state.personCount.count} person(s)</span>
            </div>
            
            {/* Engagement Score */}
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${
                state.engagement.average >= 70 ? 'bg-green-500' :
                state.engagement.average >= 40 ? 'bg-yellow-500' : 'bg-red-500'
              }`} />
              <span className="text-sm text-gray-400">
                Focus: {state.engagement.average}%
              </span>
            </div>
            
            {/* Current Emotion */}
            <div className="flex items-center gap-2 text-gray-400">
              <span className="text-sm">
                Status: {translateEmotion(state.emotion.current)}
              </span>
            </div>
          </div>
          
          <div className="text-xs text-gray-500">
            {isExam ? 'Exam mode' : 'Viewing mode'}
          </div>
        </div>
      )}

      {/* Alerts */}
      {alerts.length > 0 && (
        <div className="mt-3 space-y-2">
          {alerts.filter(a => !dismissedAlerts.has(a.id)).map(alert => (
            <AlertBanner
              key={alert.id}
              alert={alert}
              onDismiss={() => dismissAlert(alert.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

// Alert Banner Component
const AlertBanner: React.FC<{ alert: MonitoringAlert; onDismiss: () => void }> = ({ alert, onDismiss }) => {
  const colors = {
    warning: 'bg-amber-500/20 border-amber-500/50 text-amber-400',
    critical: 'bg-red-500/20 border-red-500/50 text-red-400',
    'ban_triggered': 'bg-red-600/30 border-red-600 text-red-300',
  };
  
  const icons = {
    gaze_away: Eye,
    multiple_persons: Users,
    phone_detected: Smartphone,
    emotion_anomaly: AlertTriangle,
    low_engagement: AlertCircle,
    exam_violation: Ban,
  };
  
  const Icon = icons[alert.type] || AlertCircle;
  
  return (
    <div className={`flex items-start gap-3 p-3 rounded-lg border ${colors[alert.severity]}`}>
      <Icon className="w-5 h-5 mt-0.5 flex-shrink-0" />
      <div className="flex-1">
        <p className="text-sm">{alert.message}</p>
      </div>
      <button
        onClick={onDismiss}
        className="text-current opacity-60 hover:opacity-100"
      >
        <XIcon className="w-4 h-4" />
      </button>
    </div>
  );
};

const XIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
  </svg>
);

// Translate emotions to English
const translateEmotion = (emotion: string): string => {
  const translations: Record<string, string> = {
    neutral: 'Neutral',
    happy: 'Happy',
    sad: 'Sad',
    angry: 'Angry',
    surprised: 'Surprised',
    confused: 'Confused',
    bored: 'Bored',
    focused: 'Focused',
  };
  return translations[emotion] || emotion;
};

export default AIMonitoredVideoPlayer;
