import { uploadToCloudinary, CloudinaryUploadOptions, CloudinaryUploadResult } from './cloudinary';

export async function uploadVideoToCloudinary(file: File, options: CloudinaryUploadOptions = {}): Promise<CloudinaryUploadResult> {
  const opts = { ...options, resourceType: 'video' as const };
  return await uploadToCloudinary(file, opts);
}
