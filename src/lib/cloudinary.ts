import { supabase } from './supabase'
import { sanitizeFilename, validateFileExtension } from '../utils/sanitize'

/**
 * Cloudinary utility functions using Supabase Edge Functions
 * Updated with security hardening: filename randomization and extension validation
 */

export interface CloudinaryUploadOptions {
  folder?: string
  resourceType?: 'image' | 'video' | 'raw' | 'auto'
  skipProfileUpdate?: boolean
  onProgress?: (progress: number, stage: string) => void
}

export interface CloudinaryUploadResult {
  success: boolean
  url: string
  public_id: string
  message: string
}

/**
 * Upload a file to Cloudinary via Supabase Edge Function
 * Security: Filename is randomized, extension is validated
 */
export const uploadToCloudinary = async (
  file: File,
  options: CloudinaryUploadOptions = {}
): Promise<CloudinaryUploadResult> => {
  const { onProgress } = options

  // Validate file extension
  const extCategory = options.resourceType === 'image' ? 'image' :
                      options.resourceType === 'video' ? 'video' : 'all';
  if (!validateFileExtension(file.name, extCategory)) {
    throw new Error(`Invalid file type. Allowed: ${extCategory === 'image' ? 'JPG, PNG, WebP, GIF' : extCategory === 'video' ? 'MP4, WebM' : 'JPG, PNG, PDF, DOC, MP4'}`);
  }

  // Sanitize and randomize filename
  const safeFolder = (options.folder || 'masarx-uploads').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeFilename = sanitizeFilename(file.name, safeFolder);

  // Update progress: Starting conversion
  onProgress?.(0, 'Converting file...')

  // Convert file to base64 with progress tracking
  const base64 = await fileToBase64(file, (progress) => {
    onProgress?.(progress * 0.3, 'Converting file...')
  })

  // Update progress: Conversion complete, starting upload
  onProgress?.(30, 'Uploading file...')

  // Get current session
  const { data: { session }, error: sessionError } = await supabase.auth.getSession()

  if (sessionError) {
    console.error('Session error:', sessionError)
    throw new Error('Failed to verify login status')
  }

  if (!session || !session.access_token) {
    console.warn('No active session found')
    throw new Error('You must be logged in to upload files')
  }

  console.log('Session found for user:', session.user?.email)

  // Call Edge Function with sanitized filename
  const uploadPromise = supabase.functions.invoke('upload-file', {
    body: {
      file: base64,
      fileName: safeFilename,
      contentType: file.type,
      folder: safeFolder,
      resourceType: options.resourceType || 'auto',
    }
  })

  // Add timeout for large files (5 minutes)
  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => reject(new Error('Upload timeout - file too large or slow connection')), 300000)
  })

  const { data, error } = await Promise.race([uploadPromise, timeoutPromise]) as any

  if (error) {
    throw new Error(`Upload failed: ${error.message}`)
  }

  if (!data.success) {
    throw new Error(`Upload failed: ${data.error || 'Unknown error'}`)
  }

  // Update progress: Complete
  onProgress?.(100, 'Upload complete')

  return data
}

/**
 * Convert File to base64 string with progress tracking
 */
const fileToBase64 = (file: File, onProgress?: (progress: number) => void): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    // Track progress for large files
    if (onProgress && file.size > 1024 * 1024) { // > 1MB
      reader.onprogress = (event) => {
        if (event.lengthComputable) {
          const progress = (event.loaded / event.total) * 100
          onProgress(progress)
        }
      }
    }

    reader.onload = () => {
      const base64 = reader.result as string
      // Remove the data URL prefix (e.g., "data:image/jpeg;base64,")
      const base64Data = base64.split(',')[1]
      resolve(base64Data)
    }
    reader.onerror = error => reject(error)

    reader.readAsDataURL(file)
  })
}

/**
 * Delete a file from Cloudinary via Supabase Edge Function
 */
export const deleteFromCloudinary = async (publicId: string): Promise<void> => {
  // Get current session
  const { data: { session }, error: sessionError } = await supabase.auth.getSession()

  if (sessionError) {
    console.error('Session error:', sessionError)
    throw new Error('Failed to verify login status')
  }

  if (!session || !session.access_token) {
    console.warn('No active session found')
    throw new Error('You must be logged in to delete files')
  }

  console.log('✅ Session found for user:', session.user?.email)

  // Call Edge Function for secure deletion
  const { error } = await supabase.functions.invoke('delete-file', {
    body: { publicId }
  })

  if (error) {
    throw new Error(`Delete failed: ${error.message}`)
  }
}

/**
 * Generate Cloudinary URL with transformations
 */
export const getCloudinaryUrl = (
  publicId: string,
  transformations: Record<string, any> = {}
): string => {
  const cloudName = 'de3emq8l3'
  const baseUrl = `https://res.cloudinary.com/${cloudName}/image/upload`

  const transformationString = Object.entries(transformations)
    .map(([key, value]) => `${key}_${value}`)
    .join(',')

  if (transformationString) {
    return `${baseUrl}/${transformationString}/${publicId}`
  }

  return `${baseUrl}/${publicId}`
}