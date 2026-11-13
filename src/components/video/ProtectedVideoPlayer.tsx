/**
 * Protected Video Player
 * 
 * Features:
 * - 30-second signed URLs (auto-refresh)
 * - IP-bound access (link sharing impossible)
 * - Dynamic watermark with student info
 * - Anti-download protection
 * - Screen recording detection
 * 
 * @example
 * <ProtectedVideoPlayer
 *   videoId="video-123"
 *   videoTitle="Introduction to Physics"
 *   onComplete={() => {}}
 *   onProgress={(progress) => {}}
 * />
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Lock, Play, Pause, Volume2, VolumeX, Maximize, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { generateSignedVideoURL } from '../../lib/signedURLGenerator';

interface ProtectedVideoPlayerProps {
  videoId: string;
  videoTitle: string;
  videoUrl?: string;
  initialQuality?: '1080p' | '720p' | '480p' | '360p';
  onComplete?: () => void;
  onProgress?: (progress: number) => void;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  className?: string;
}

interface VideoState {
  isLoading: boolean;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isFullscreen: boolean;
  quality: '1080p' | '720p' | '480p' | '360p';
  availableQualities: string[];
  error: string | null;
  showControls: boolean;
}

interface SignedURLData {
  url: string;
  expiresAt: number;
  token: string;
}

const QUALITY_OPTIONS = ['1080p', '720p', '480p', '360p'] as const;

export const ProtectedVideoPlayer: React.FC<ProtectedVideoPlayerProps> = ({
  videoId,
  videoTitle,
  videoUrl,
  initialQuality = '720p',
  onComplete,
  onProgress,
  onTimeUpdate,
  className = '',
}) => {
  const { user } = useAuth();
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const controlsTimeoutRef = useRef<NodeJS.Timeout>();
  const urlRefreshIntervalRef = useRef<NodeJS.Timeout>();
  const signedURLRef = useRef<SignedURLData | null>(null);
  const lastReportedProgressRef = useRef(0);
  const watchStartTimeRef = useRef<number>(0);

  const [state, setState] = useState<VideoState>({
    isLoading: true,
    isPlaying: false,
    isBuffering: false,
    currentTime: 0,
    duration: 0,
    volume: 1,
    isMuted: false,
    isFullscreen: false,
    quality: initialQuality,
    availableQualities: ['720p', '480p'],
    error: null,
    showControls: true,
  });

  const [watermarkText, setWatermarkText] = useState<string>('');
  const [isRecordingDetected, setIsRecordingDetected] = useState(false);
  const [showSecurityAlert, setShowSecurityAlert] = useState(false);

  // Detect if URL is external (Cloudinary, Google Drive, YouTube, etc.) vs Supabase Storage
  const isExternalUrl = videoUrl && !videoUrl.includes('supabase.co/storage/v1/object/public/videos/');

  /**
   * Generate or refresh signed URL (Client-side version - no Edge Function needed)
   */
  const getSignedURL = useCallback(async (): Promise<string | null> => {
    // If external URL provided, use it directly
    if (isExternalUrl && videoUrl) {
      return videoUrl;
    }

    if (!user) {
      setState(prev => ({ ...prev, error: 'Authentication required' }));
      return null;
    }

    try {
      // Use client-side signed URL generator for Supabase Storage videos
      const result = await generateSignedVideoURL(videoId, 'videos', 30);
      
      if (!result) {
        throw new Error('Failed to generate video URL');
      }

      signedURLRef.current = result;
      return result.url;
    } catch {
      setState(prev => ({
        ...prev,
        error: 'Failed to load video',
        isLoading: false,
      }));
      return null;
    }
  }, [user, videoId, isExternalUrl, videoUrl]);

  /**
   * Setup watermark
   */
  const setupWatermark = useCallback(async () => {
    if (!user) return;

    try {
      // Get user info for watermark
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name, phone, email')
        .eq('id', user.id)
        .single();

      if (profile) {
        const name = profile.full_name || profile.email?.split('@')[0] || 'Unknown';
        const phone = profile.phone || 'N/A';
        const userIdShort = user.id.substring(0, 8);
        
        setWatermarkText(`${name} | ${phone} | ${userIdShort}`);
      }
    } catch {
    }
  }, [user]);

  /**
   * Initialize video player
   */
  useEffect(() => {
    let isMounted = true;

    const init = async () => {
      setState(prev => ({ ...prev, isLoading: true }));

      // Check admin content restrictions before allowing playback
      if (user && videoId) {
        try {
          const { data: restriction } = await supabase
            .from('user_content_restrictions')
            .select('is_blocked')
            .eq('user_id', user.id)
            .eq('content_id', videoId)
            .eq('content_type', 'video')
            .eq('is_blocked', true)
            .maybeSingle();

          if (restriction) {
            setState(prev => ({
              ...prev,
              isLoading: false,
              error: 'Access to this specific lesson has been restricted by Admin.',
            }));
            return;
          }
        } catch {
          // If restriction check fails, allow playback (fail open)
        }
      }

      await setupWatermark();
      
      const url = await getSignedURL();
      
      if (url && isMounted && videoRef.current) {
        videoRef.current.src = url;
        // For external URLs, we don't need to wait for signed URL logic
        setState(prev => ({ ...prev, isLoading: false }));
      }
    };

    init();

    return () => {
      isMounted = false;
      clearInterval(urlRefreshIntervalRef.current);
    };
  }, [getSignedURL, setupWatermark]);

  /**
   * Auto-refresh URL before expiry (every 25 seconds) - only for Supabase Storage videos
   */
  useEffect(() => {
    // Skip URL refresh for external URLs (they don't expire)
    if (isExternalUrl) return;

    if (state.isPlaying && signedURLRef.current) {
      urlRefreshIntervalRef.current = setInterval(async () => {
        const url = await getSignedURL();
        if (url && videoRef.current) {
          const currentTime = videoRef.current.currentTime;
          videoRef.current.src = url;
          videoRef.current.currentTime = currentTime;
          if (state.isPlaying) {
            await videoRef.current.play();
          }
        }
      }, 25000); // Refresh every 25 seconds
    }

    return () => {
      clearInterval(urlRefreshIntervalRef.current);
    };
  }, [state.isPlaying, getSignedURL, isExternalUrl]);

  /**
   * Handle visibility change (pause when tab hidden)
   */
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && videoRef.current && state.isPlaying) {
        videoRef.current.pause();
        setState(prev => ({ ...prev, isPlaying: false }));
        
        // Log potential cheating attempt
        if (user) {
          supabase.from('ai_monitoring_logs').insert({
            user_id: user.id,
            event_type: 'tab_switch',
            details: { video_id: videoId, timestamp: Date.now() },
            severity: 'warning',
          });
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [state.isPlaying, user, videoId]);

  /**
   * Screen recording detection
   */
  useEffect(() => {
    const detectRecording = () => {
      // Check for common screen recording indicators
      const indicators = [
        'getDisplayMedia' in navigator,
        (window as any).chrome?.runtime?.onConnect,
        document.documentElement.getAttribute('data-screen-recording'),
      ];

      if (indicators.some(Boolean)) {
        setIsRecordingDetected(true);
        setShowSecurityAlert(true);
        
        // Log to security system
        if (user) {
          supabase.from('security_threats').insert({
            user_id: user.id,
            threat_type: 'SCREEN_RECORDING_DETECTED',
            request_path: window.location.pathname,
            timestamp: new Date().toISOString(),
          });
        }
      }
    };

    const interval = setInterval(detectRecording, 5000);
    return () => clearInterval(interval);
  }, [user]);

  /**
   * Video event handlers
   */
  const handlePlay = () => {
    watchStartTimeRef.current = Date.now();
    setState(prev => ({ ...prev, isPlaying: true }));
    hideControlsAfterDelay();
  };

  const handlePause = () => {
    setState(prev => ({ ...prev, isPlaying: false }));
    
    // Calculate watch time
    if (watchStartTimeRef.current > 0) {
      const watchTime = (Date.now() - watchStartTimeRef.current) / 1000;
      
      // Log watch time
      if (user && videoRef.current) {
        supabase.from('video_access_logs').update({
          watch_duration_seconds: watchTime,
        }).eq('user_id', user.id)
         .eq('content_id', videoId)
         .order('accessed_at', { ascending: false })
         .limit(1);
      }
    }
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current) return;

    const { currentTime, duration } = videoRef.current;
    const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

    setState(prev => ({
      ...prev,
      currentTime,
      duration,
    }));

    onTimeUpdate?.(currentTime, duration);

    // Report progress every 10%
    if (progress - lastReportedProgressRef.current >= 10) {
      lastReportedProgressRef.current = progress;
      onProgress?.(progress);
    }
  };

  const handleEnded = () => {
    setState(prev => ({ ...prev, isPlaying: false }));
    onComplete?.();
    
    // Mark as completed
    if (user) {
      supabase.from('video_access_logs').update({
        completed_watch: true,
      }).eq('user_id', user.id)
       .eq('content_id', videoId)
       .order('accessed_at', { ascending: false })
       .limit(1);
    }
  };

  const handleError = (e?: Event) => {
    let errorMessage = 'Video unavailable';
    
    // Get more specific error information from the video element
    if (videoRef.current) {
      const video = videoRef.current;
      const error = video.error;
      
      if (error) {
        switch (error.code) {
          case MediaError.MEDIA_ERR_ABORTED:
            errorMessage = 'Video loading was aborted';
            break;
          case MediaError.MEDIA_ERR_NETWORK:
            errorMessage = 'Network error - failed to load video';
            break;
          case MediaError.MEDIA_ERR_DECODE:
            errorMessage = 'Video format not supported or corrupted';
            break;
          case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
            errorMessage = 'Video source not supported or URL expired';
            break;
          default:
            errorMessage = `Video error: ${error.message || 'Unknown error'}`;
        }
      }
    }
    
    ;({
      errorMessage,
      videoId,
      videoUrl: videoRef.current?.src,
      error: e,
      videoError: videoRef.current?.error,
    });
    
    setState(prev => ({
      ...prev,
      error: errorMessage,
      isLoading: false,
      isBuffering: false,
    }));
  };

  /**
   * Control handlers
   */
  const togglePlay = () => {
    if (!videoRef.current) return;

    if (state.isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play();
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;

    videoRef.current.muted = !state.isMuted;
    setState(prev => ({ ...prev, isMuted: !prev.isMuted }));
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!videoRef.current) return;

    const volume = parseFloat(e.target.value);
    videoRef.current.volume = volume;
    setState(prev => ({ ...prev, volume, isMuted: volume === 0 }));
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!videoRef.current) return;

    const time = parseFloat(e.target.value);
    videoRef.current.currentTime = time;
    setState(prev => ({ ...prev, currentTime: time }));
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;

    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen();
      setState(prev => ({ ...prev, isFullscreen: true }));
    } else {
      document.exitFullscreen();
      setState(prev => ({ ...prev, isFullscreen: false }));
    }
  };

  const changeQuality = async (quality: typeof state.quality) => {
    if (!videoRef.current) return;

    const currentTime = videoRef.current.currentTime;
    const wasPlaying = !videoRef.current.paused;

    setState(prev => ({ ...prev, quality, isLoading: true }));

    // For external URLs, quality change is not applicable - just keep the same URL
    if (isExternalUrl && videoUrl) {
      videoRef.current.src = videoUrl;
      videoRef.current.currentTime = currentTime;
      
      if (wasPlaying) {
        await videoRef.current.play();
      }
      
      setState(prev => ({ ...prev, isLoading: false }));
      return;
    }

    // Get new signed URL with quality for Supabase Storage videos
    const url = await getSignedURL();
    
    if (url) {
      videoRef.current.src = url;
      videoRef.current.currentTime = currentTime;
      
      if (wasPlaying) {
        await videoRef.current.play();
      }
      
      setState(prev => ({ ...prev, isLoading: false }));
    }
  };

  const hideControlsAfterDelay = () => {
    clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      if (state.isPlaying) {
        setState(prev => ({ ...prev, showControls: false }));
      }
    }, 3000);
  };

  const showControls = () => {
    setState(prev => ({ ...prev, showControls: true }));
    hideControlsAfterDelay();
  };

  /**
   * Format time (seconds to MM:SS)
   */
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Loading state
  if (state.isLoading && !state.error) {
    return (
      <div className={`relative bg-black rounded-lg overflow-hidden ${className}`} style={{ aspectRatio: '16/9' }}>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-brand-gold border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-white/80">Loading video...</p>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (state.error) {
    return (
      <div className={`relative bg-black rounded-lg overflow-hidden ${className}`} style={{ aspectRatio: '16/9' }}>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center text-red-400 dark:text-red-300">
            <AlertTriangle className="w-12 h-12 mx-auto mb-4" />
            <p className="mb-4">{state.error}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-brand-gold text-black rounded-lg hover:bg-brand-gold/90"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative bg-black rounded-lg overflow-hidden select-none ${className}`}
      style={{ aspectRatio: '16/9' }}
      onMouseMove={showControls}
      onMouseLeave={() => state.isPlaying && setState(prev => ({ ...prev, showControls: false }))}
    >
      {/* Screen recording alert */}
      {showSecurityAlert && (
        <div className="absolute inset-0 bg-red-900/90 z-50 flex items-center justify-center">
          <div className="text-center text-white p-8">
            <AlertTriangle className="w-16 h-16 mx-auto mb-4 text-red-300 dark:text-red-300" />
            <h3 className="text-xl font-bold mb-2">Screen recording detected!</h3>
            <p className="mb-4">Recording content is prohibited. An alert will be sent to administration.</p>
            <button
              onClick={() => setShowSecurityAlert(false)}
              className="px-6 py-2 bg-card text-red-900 dark:text-red-300 rounded-lg font-medium"
            >
              Understood
            </button>
          </div>
        </div>
      )}

      {/* Video element */}
      <video
        ref={videoRef}
        className="w-full h-full"
        onPlay={handlePlay}
        onPause={handlePause}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded}
        onError={handleError}
        onWaiting={() => setState(prev => ({ ...prev, isBuffering: true }))}
        onCanPlay={() => setState(prev => ({ ...prev, isBuffering: false }))}
        onContextMenu={(e) => e.preventDefault()}
        controlsList="nodownload noremoteplayback"
        disablePictureInPicture
        playsInline
      />

      {/* Dynamic Watermark */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {watermarkText && (
          <>
            {/* Multiple positions for security */}
            <div className="absolute top-4 left-4 text-white/40 text-sm font-medium select-none transform -rotate-12">
              {watermarkText}
            </div>
            <div className="absolute top-1/4 right-4 text-white/30 text-xs font-medium select-none transform rotate-12">
              {watermarkText}
            </div>
            <div className="absolute bottom-1/3 left-1/4 text-white/30 text-xs font-medium select-none transform -rotate-6">
              {watermarkText}
            </div>
            <div className="absolute bottom-4 right-4 text-white/40 text-sm font-medium select-none transform rotate-12">
              {watermarkText}
            </div>
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-white/20 text-lg font-bold select-none">
              {watermarkText}
            </div>
          </>
        )}
      </div>

      {/* Loading overlay */}
      {state.isBuffering && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
          <div className="w-12 h-12 border-4 border-white border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {/* Custom Controls */}
      <div
        className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 to-transparent p-4 transition-opacity duration-300 ${
          state.showControls ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {/* Progress bar */}
        <div className="mb-4">
          <input
            type="range"
            min={0}
            max={state.duration || 100}
            value={state.currentTime}
            onChange={handleSeek}
            className="w-full h-1 bg-white/30 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-brand-gold [&::-webkit-slider-thumb]:rounded-full"
          />
        </div>

        {/* Controls row */}
        <div className="flex items-center gap-4">
          {/* Play/Pause */}
          <button
            onClick={togglePlay}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-white/20 hover:bg-white/30 transition-colors"
          >
            {state.isPlaying ? (
              <Pause className="w-5 h-5 text-white" />
            ) : (
              <Play className="w-5 h-5 text-white ml-0.5" />
            )}
          </button>

          {/* Time display */}
          <span className="text-white text-sm">
            {formatTime(state.currentTime)} / {formatTime(state.duration)}
          </span>

          {/* Volume */}
          <div className="flex items-center gap-2">
            <button onClick={toggleMute} className="text-white/80 hover:text-white">
              {state.isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={state.volume}
              onChange={handleVolumeChange}
              className="w-20 h-1 bg-white/30 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:bg-card [&::-webkit-slider-thumb]:rounded-full"
            />
          </div>

          {/* Quality selector */}
          <div className="relative group">
            <button className="px-2 py-1 bg-white/20 rounded text-white text-xs hover:bg-white/30">
              {state.quality}
            </button>
            <div className="absolute bottom-full left-0 mb-2 hidden group-hover:block bg-black/90 rounded-lg overflow-hidden">
              {QUALITY_OPTIONS.map((quality) => (
                <button
                  key={quality}
                  onClick={() => changeQuality(quality)}
                  className={`block w-full px-4 py-2 text-xs text-left hover:bg-white/20 ${
                    state.quality === quality ? 'bg-brand-gold/50 text-white' : 'text-white/80'
                  }`}
                >
                  {quality}
                </button>
              ))}
            </div>
          </div>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Security indicator */}
          <div className="flex items-center gap-1 text-white/60 text-xs">
            <Lock className="w-3 h-3" />
            <span>Protected</span>
          </div>

          {/* Fullscreen */}
          <button
            onClick={toggleFullscreen}
            className="text-white/80 hover:text-white"
          >
            <Maximize className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProtectedVideoPlayer;
