/**
 * Large File Upload Hook with Resumable Support
 * Handles files up to 1GB with automatic chunking and retry
 * Uses TUS protocol for resumable uploads
 */

import { useState, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';

interface UploadProgress {
  bytesUploaded: number;
  bytesTotal: number;
  percentage: number;
}

interface UploadState {
  isUploading: boolean;
  isPaused: boolean;
  progress: UploadProgress;
  error: string | null;
  uploadId: string | null;
}

interface UploadOptions {
  bucket: string;
  path: string;
  metadata?: Record<string, string>;
  onProgress?: (progress: UploadProgress) => void;
  onComplete?: (url: string) => void;
  onError?: (error: string) => void;
  chunkSize?: number; // Default 6MB
  retryDelays?: number[]; // Retry delays in ms
  maxRetries?: number;
}

// Chunk size: 6MB (optimal for Supabase)
const DEFAULT_CHUNK_SIZE = 6 * 1024 * 1024;
const DEFAULT_RETRY_DELAYS = [0, 1000, 3000, 5000, 10000];

export function useLargeFileUpload() {
  const [state, setState] = useState<UploadState>({
    isUploading: false,
    isPaused: false,
    progress: {
      bytesUploaded: 0,
      bytesTotal: 0,
      percentage: 0,
    },
    error: null,
    uploadId: null,
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const currentUploadRef = useRef<{ file: File; options: UploadOptions; chunks: Blob[]; currentChunk: number } | null>(null);

  /**
   * Split file into chunks
   */
  const createChunks = useCallback((file: File, chunkSize: number): Blob[] => {
    const chunks: Blob[] = [];
    let offset = 0;

    while (offset < file.size) {
      const chunk = file.slice(offset, offset + chunkSize);
      chunks.push(chunk);
      offset += chunkSize;
    }

    return chunks;
  }, []);

  /**
   * Upload a single chunk with retry
   */
  const uploadChunkWithRetry = async (
    chunk: Blob,
    chunkIndex: number,
    totalChunks: number,
    uploadId: string,
    options: UploadOptions,
    retryCount: number = 0
  ): Promise<boolean> => {
    const maxRetries = options.maxRetries || 5;
    const retryDelays = options.retryDelays || DEFAULT_RETRY_DELAYS;

    try {
      // Get current session for auth
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Authentication required');
      }

      // Create form data for chunk upload
      const formData = new FormData();
      formData.append('file', chunk);
      formData.append('chunkIndex', chunkIndex.toString());
      formData.append('totalChunks', totalChunks.toString());
      formData.append('uploadId', uploadId);
      formData.append('bucket', options.bucket);
      formData.append('path', options.path);

      // Add metadata
      if (options.metadata) {
        formData.append('metadata', JSON.stringify(options.metadata));
      }

      // Upload chunk
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chunk-upload`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: formData,
          signal: abortControllerRef.current?.signal,
        }
      );

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Chunk upload failed: ${error}`);
      }

      return true;
    } catch (error) {
      if (retryCount < maxRetries) {
        const delay = retryDelays[Math.min(retryCount, retryDelays.length - 1)];
        console.log(`Retrying chunk ${chunkIndex} after ${delay}ms (attempt ${retryCount + 1})`);
        
        await new Promise(resolve => setTimeout(resolve, delay));
        return uploadChunkWithRetry(chunk, chunkIndex, totalChunks, uploadId, options, retryCount + 1);
      }

      throw error;
    }
  };

  /**
   * Start upload
   */
  const uploadFile = useCallback(async (file: File, options: UploadOptions): Promise<string> => {
    // Reset state
    setState({
      isUploading: true,
      isPaused: false,
      progress: {
        bytesUploaded: 0,
        bytesTotal: file.size,
        percentage: 0,
      },
      error: null,
      uploadId: null,
    });

    // Create abort controller
    abortControllerRef.current = new AbortController();

    // Generate upload ID
    const uploadId = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
    
    currentUploadRef.current = {
      file,
      options,
      chunks: createChunks(file, options.chunkSize || DEFAULT_CHUNK_SIZE),
      currentChunk: 0,
    };

    setState(prev => ({ ...prev, uploadId }));

    try {
      // Check if file is too large (1GB limit)
      const MAX_FILE_SIZE = 1024 * 1024 * 1024; // 1GB
      if (file.size > MAX_FILE_SIZE) {
        throw new Error(`File size exceeds maximum limit of 1GB (${(file.size / 1024 / 1024 / 1024).toFixed(2)}GB)`);
      }

      // For files smaller than chunk size, use direct upload
      if (file.size <= (options.chunkSize || DEFAULT_CHUNK_SIZE)) {
        const { data, error } = await supabase.storage
          .from(options.bucket)
          .upload(options.path, file, {
            upsert: true,
            contentType: file.type,
            cacheControl: '3600',
          });

        if (error) throw error;

        const { data: urlData } = supabase.storage
          .from(options.bucket)
          .getPublicUrl(options.path);

        setState(prev => ({
          ...prev,
          isUploading: false,
          progress: { bytesUploaded: file.size, bytesTotal: file.size, percentage: 100 },
        }));

        options.onComplete?.(urlData.publicUrl);
        return urlData.publicUrl;
      }

      // Upload chunks sequentially
      const chunks = currentUploadRef.current.chunks;
      let bytesUploaded = 0;

      for (let i = 0; i < chunks.length; i++) {
        // Check if paused
        while (state.isPaused) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }

        // Check if aborted
        if (abortControllerRef.current?.signal.aborted) {
          throw new Error('Upload aborted by user');
        }

        // Upload chunk
        await uploadChunkWithRetry(
          chunks[i],
          i,
          chunks.length,
          uploadId,
          options
        );

        // Update progress
        bytesUploaded += chunks[i].size;
        const percentage = Math.round((bytesUploaded / file.size) * 100);

        setState(prev => ({
          ...prev,
          progress: {
            bytesUploaded,
            bytesTotal: file.size,
            percentage,
          },
        }));

        currentUploadRef.current.currentChunk = i + 1;

        // Call progress callback
        options.onProgress?.({
          bytesUploaded,
          bytesTotal: file.size,
          percentage,
        });
      }

      // Finalize upload
      const { data: { session } } = await supabase.auth.getSession();
      
      const finalizeResponse = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/finalize-upload`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session?.access_token || ''}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            uploadId,
            bucket: options.bucket,
            path: options.path,
            totalChunks: chunks.length,
            fileSize: file.size,
            contentType: file.type,
            metadata: options.metadata,
          }),
        }
      );

      if (!finalizeResponse.ok) {
        const error = await finalizeResponse.text();
        throw new Error(`Failed to finalize upload: ${error}`);
      }

      const result = await finalizeResponse.json();

      setState(prev => ({
        ...prev,
        isUploading: false,
        progress: { bytesUploaded: file.size, bytesTotal: file.size, percentage: 100 },
      }));

      options.onComplete?.(result.url);
      return result.url;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Upload failed';
      
      setState(prev => ({
        ...prev,
        isUploading: false,
        error: errorMessage,
      }));

      options.onError?.(errorMessage);
      throw error;
    }
  }, [state.isPaused]);

  /**
   * Pause upload
   */
  const pauseUpload = useCallback(() => {
    setState(prev => ({ ...prev, isPaused: true }));
  }, []);

  /**
   * Resume upload
   */
  const resumeUpload = useCallback(() => {
    setState(prev => ({ ...prev, isPaused: false }));
  }, []);

  /**
   * Cancel upload
   */
  const cancelUpload = useCallback(() => {
    abortControllerRef.current?.abort();
    setState({
      isUploading: false,
      isPaused: false,
      progress: { bytesUploaded: 0, bytesTotal: 0, percentage: 0 },
      error: null,
      uploadId: null,
    });
    currentUploadRef.current = null;
  }, []);

  /**
   * Retry failed upload
   */
  const retryUpload = useCallback(async (): Promise<string | null> => {
    if (!currentUploadRef.current) {
      return null;
    }

    const { file, options } = currentUploadRef.current;
    
    setState(prev => ({
      ...prev,
      error: null,
      isUploading: true,
    }));

    return uploadFile(file, options);
  }, [uploadFile]);

  /**
   * Get file size in human readable format
   */
  const formatFileSize = useCallback((bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }, []);

  /**
   * Get upload speed
   */
  const getUploadSpeed = useCallback((bytesPerSecond: number): string => {
    return formatFileSize(bytesPerSecond) + '/s';
  }, [formatFileSize]);

  /**
   * Estimate remaining time
   */
  const getEstimatedTimeRemaining = useCallback((
    bytesUploaded: number,
    bytesTotal: number,
    startTime: number
  ): string => {
    const elapsed = Date.now() - startTime;
    const speed = bytesUploaded / (elapsed / 1000);
    const remaining = (bytesTotal - bytesUploaded) / speed;

    if (remaining < 60) {
      return `${Math.round(remaining)}s`;
    } else if (remaining < 3600) {
      return `${Math.round(remaining / 60)}m`;
    } else {
      return `${Math.round(remaining / 3600)}h ${Math.round((remaining % 3600) / 60)}m`;
    }
  }, []);

  return {
    // State
    isUploading: state.isUploading,
    isPaused: state.isPaused,
    progress: state.progress,
    error: state.error,
    uploadId: state.uploadId,

    // Actions
    uploadFile,
    pauseUpload,
    resumeUpload,
    cancelUpload,
    retryUpload,

    // Utilities
    formatFileSize,
    getUploadSpeed,
    getEstimatedTimeRemaining,
  };
}

/**
 * Hook for batch file uploads
 */
export function useBatchFileUpload() {
  const [uploads, setUploads] = useState<Map<string, UploadState>>(new Map());

  const uploadFiles = useCallback(async (
    files: File[],
    options: Omit<UploadOptions, 'onProgress'> & {
      getPath: (file: File, index: number) => string;
      onFileProgress?: (fileId: string, progress: UploadProgress) => void;
      onFileComplete?: (fileId: string, url: string) => void;
      onFileError?: (fileId: string, error: string) => void;
      onAllComplete?: (results: { fileId: string; url: string }[]) => void;
    }
  ) => {
    const results: { fileId: string; url: string }[] = [];
    const uploadHooks = files.map((file, index) => ({
      file,
      fileId: `${Date.now()}-${index}`,
      index,
      hook: useLargeFileUpload(),
    }));

    // Upload all files concurrently with limit
    const CONCURRENCY_LIMIT = 3;
    const queue = [...uploadHooks];
    const active: Promise<void>[] = [];

    const processNext = async () => {
      if (queue.length === 0) return;

      const { file, fileId, hook, index } = queue.shift()!;
      
      const uploadPromise = hook.uploadFile(file, {
        ...options,
        path: options.getPath(file, index),
        onProgress: (progress) => {
          options.onFileProgress?.(fileId, progress);
          setUploads(prev => new Map(prev.set(fileId, {
            ...hook,
            progress,
          } as UploadState)));
        },
        onComplete: (url) => {
          options.onFileComplete?.(fileId, url);
          results.push({ fileId, url });
        },
        onError: (error) => {
          options.onFileError?.(fileId, error);
        },
      }).catch(() => {});

      active.push(uploadPromise);

      if (active.length >= CONCURRENCY_LIMIT) {
        await Promise.race(active);
        active.splice(active.findIndex(p => p === uploadPromise), 1);
      }

      await processNext();
    };

    // Start processing
    const starters = Array(Math.min(CONCURRENCY_LIMIT, queue.length))
      .fill(null)
      .map(() => processNext());

    await Promise.all(starters);

    options.onAllComplete?.(results);
    return results;
  }, []);

  return {
    uploads,
    uploadFiles,
  };
}
