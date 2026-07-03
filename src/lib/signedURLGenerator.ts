/**
 * Signed URL Generator - Client-side version
 * Generates secure URLs for video content without Edge Function
 */

import { supabase } from './supabase';

interface SignedURLResult {
  url: string;
  expiresAt: number;
  token: string;
}

/**
 * Generate signed URL for video (using Supabase Storage directly)
 */
export async function generateSignedVideoURL(
  videoId: string,
  bucket: string = 'videos',
  expirySeconds: number = 30
): Promise<SignedURLResult | null> {
  try {
    // Get the video path
    const { data: video } = await supabase
      .from('course_videos')
      .select('video_url, title')
      .eq('id', videoId)
      .single();

    if (!video?.video_url) {
      console.error('Video not found:', videoId);
      return null;
    }

    // Extract path from URL
    const url = new URL(video.video_url);
    const path = url.pathname.replace(`/storage/v1/object/public/${bucket}/`, '');

    // Generate signed URL using Supabase Storage
    const { data, error } = await supabase
      .storage
      .from(bucket)
      .createSignedUrl(path, expirySeconds);

    if (error || !data) {
      console.error('Failed to generate signed URL:', error);
      return null;
    }

    // Log access
    const { getCurrentUser } = await import('./currentUser');
    const user = await getCurrentUser();
    if (user) {
      await supabase.from('video_access_logs').insert({
        user_id: user.id,
        content_type: 'video',
        content_id: videoId,
        token: 'client-generated',
        quality: '720p',
        accessed_at: new Date().toISOString(),
      });
    }

    return {
      url: data.signedUrl,
      expiresAt: Date.now() + (expirySeconds * 1000),
      token: 'client-generated',
    };
  } catch (error) {
    console.error('Signed URL generation failed:', error);
    return null;
  }
}

/**
 * Refresh signed URL before expiry
 */
export async function refreshVideoURL(
  videoId: string,
  currentTime: number = 0
): Promise<{ url: string; currentTime: number } | null> {
  const result = await generateSignedVideoURL(videoId);
  
  if (!result) return null;
  
  return {
    url: result.url,
    currentTime,
  };
}

/**
 * Check if URL is expired
 */
export function isURLExpired(expiresAt: number): boolean {
  return Date.now() >= expiresAt - 5000; // 5 seconds buffer
}
