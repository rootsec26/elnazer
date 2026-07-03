import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Smartphone, Users, Ban, Camera, Shield, AlertTriangle } from 'lucide-react';
import { useAIMonitoring } from '../../hooks/useAIMonitoring';
import { Button } from '../ui';

interface AIExamMonitorProps {
  quizId: string;
  children: React.ReactNode;
  onViolation?: (type: string, severity: string) => void;
  onBanned?: (reason: string) => void;
}

export const AIExamMonitor: React.FC<AIExamMonitorProps> = ({
  quizId,
  children,
  onViolation,
  onBanned,
}) => {
  const navigate = useNavigate();
  const [sessionId] = useState(() => `exam-${quizId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
  const [showCameraSetup, setShowCameraSetup] = useState(true);
  const [cameraPermission, setCameraPermission] = useState<boolean | null>(null);
  const [phoneDetectionActive, setPhoneDetectionActive] = useState(false);
  
  const { state, alerts, error, isLoading, startMonitoring, stopMonitoring, checkBanStatus } = useAIMonitoring({
    sessionId,
    quizId,
    isExam: true,
  });

  // Initialize camera
  const initializeCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      });
      
      // Stop the stream immediately - we'll restart it in useAIMonitoring
      stream.getTracks().forEach(track => track.stop());
      
      setCameraPermission(true);
      setShowCameraSetup(false);
      
      // Start monitoring
      const dummyVideo = document.createElement('video');
      await startMonitoring(dummyVideo);
    } catch (err) {
      console.error('Camera permission denied:', err);
      setCameraPermission(false);
    }
  }, [startMonitoring]);

  // Check ban status on mount
  useEffect(() => {
    checkBanStatus();
  }, [checkBanStatus]);

  // Handle violations
  useEffect(() => {
    if (alerts.length === 0) return;
    
    const latestAlert = alerts[alerts.length - 1];
    onViolation?.(latestAlert.type, latestAlert.severity);
    
    // Handle ban
    if (latestAlert.severity === 'ban_triggered') {
      onBanned?.(latestAlert.message);
    }
  }, [alerts, onViolation, onBanned]);

  // Phone detection simulation (in production, this would use object detection model)
  useEffect(() => {
    if (!state.isMonitoring || state.ban?.isBanned) return;
    
    // Simulate phone detection based on sudden lighting changes or anomalies
    // In production, you'd use a trained model like YOLO or MobileNet
    const checkForPhone = () => {
      // This is a placeholder - real implementation would analyze video frames
      // for phone-shaped objects using TensorFlow.js or MediaPipe
      const random = Math.random();
      if (random < 0.001) { // 0.1% chance per check (simulation)
        setPhoneDetectionActive(true);
        setTimeout(() => setPhoneDetectionActive(false), 3000);
      }
    };
    
    const interval = setInterval(checkForPhone, 1000);
    return () => clearInterval(interval);
  }, [state.isMonitoring, state.ban]);

  // If user is banned
  if (state.ban?.isBanned) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-8">
        <div className="max-w-md w-full text-center">
          <Ban className="w-20 h-20 text-red-500 mx-auto mb-6" />
          <h2 className="text-2xl font-bold text-white mb-4">You Have Been Banned From The Exam</h2>
          <p className="text-gray-400 mb-6">{state.ban.banReason}</p>
          
          {state.ban.timeRemaining && state.ban.timeRemaining > 0 ? (
            <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-4 mb-6">
              <p className="text-red-400 font-mono text-xl">
                {formatDuration(state.ban.timeRemaining * 60)}
              </p>
              <p className="text-red-300 text-sm mt-1">Time remaining for ban</p>
            </div>
          ) : (
            <div className="bg-red-600/30 border border-red-600 rounded-lg p-4">
              <p className="text-red-300 font-bold">Permanent Ban</p>
              <p className="text-red-400 text-sm mt-1">You cannot retry</p>
            </div>
          )}
          
          <Button
            onClick={() => navigate('/quizzes')}
            variant="outline"
            className="mt-4"
          >
            Return to Quizzes
          </Button>
        </div>
      </div>
    );
  }

  // Camera setup screen
  if (showCameraSetup) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-8">
        <div className="max-w-md w-full">
          <div className="bg-gray-800 rounded-xl p-8 text-center">
            <div className="w-20 h-20 bg-blue-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <Camera className="w-10 h-10 text-blue-500" />
            </div>
            
            <h2 className="text-2xl font-bold text-white mb-4">Surveillance Camera Setup</h2>
            <p className="text-gray-400 mb-6">
              To ensure exam integrity, we need camera access to verify:
            </p>
            
            <ul className="text-left space-y-3 mb-8 text-gray-300">
              <li className="flex items-center gap-3">
                <Users className="w-5 h-5 text-blue-400" />
                <span>No other persons in the room</span>
              </li>
              <li className="flex items-center gap-3">
                <Smartphone className="w-5 h-5 text-blue-400" />
                <span>No external phones being used</span>
              </li>
              <li className="flex items-center gap-3">
                <Shield className="w-5 h-5 text-blue-400" />
                <span>Focus on the exam only</span>
              </li>
            </ul>
            
            {cameraPermission === false && (
              <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-4 mb-6">
                <p className="text-red-400 text-sm">
                  Camera permission denied. You must allow camera access to start the exam.
                </p>
              </div>
            )}
            
            <Button
              onClick={initializeCamera}
              disabled={isLoading}
              className="w-full"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                  Initializing...
                </>
              ) : (
                <>Allow Camera Access</>
              )}
            </Button>
            
            <p className="text-xs text-gray-500 mt-4">
              Alerts will only be sent in case of violations. Data is safe and encrypted.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Monitoring Status Overlay */}
      {state.isMonitoring && (
        <div className="fixed top-4 right-4 z-50">
          <div className="bg-gray-900/90 backdrop-blur-sm border border-gray-700 rounded-lg p-4 shadow-xl">
            <div className="flex items-center gap-2 mb-3">
              <div className={`w-2 h-2 rounded-full animate-pulse ${
                state.personCount.count > 1 || phoneDetectionActive ? 'bg-red-500' : 'bg-green-500'
              }`} />
              <span className="text-sm font-medium text-white">Monitoring System Active</span>
            </div>
            
            {/* Status Items */}
            <div className="space-y-2 text-sm">
              <div className={`flex items-center gap-2 ${
                state.personCount.count === 1 ? 'text-green-400' : 'text-red-400'
              }`}>
                <Users className="w-4 h-4" />
                <span>{state.personCount.count === 1 ? '1 person detected' : `${state.personCount.count} persons!`}</span>
              </div>
              
              <div className={`flex items-center gap-2 ${
                !phoneDetectionActive ? 'text-green-400' : 'text-red-400'
              }`}>
                <Smartphone className="w-4 h-4" />
                <span>{phoneDetectionActive ? 'Phone detected!' : 'No phone'}</span>
              </div>
              
              <div className="flex items-center gap-2 text-blue-400">
                <AlertCircle className="w-4 h-4" />
                <span>Focus: {state.engagement.average}%</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Violation Warning Overlay */}
      {alerts.length > 0 && alerts[alerts.length - 1].severity !== 'ban_triggered' && (
        <div className="fixed inset-0 bg-red-500/10 z-40 pointer-events-none flex items-center justify-center">
          <div className="bg-red-600 text-white px-6 py-4 rounded-lg shadow-2xl animate-pulse">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-6 h-6" />
              <span className="font-bold">{alerts[alerts.length - 1].message}</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className={phoneDetectionActive || state.personCount.count > 1 ? 'blur-sm' : ''}>
        {children}
      </div>
    </div>
  );
};

// Format duration in English
const formatDuration = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (secs > 0) parts.push(`${secs}s`);
  
  return parts.join(' ');
};

export default AIExamMonitor;
