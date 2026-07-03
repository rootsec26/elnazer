const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || "drkj553pi";
const CLOUDINARY_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || "acla6tza";

function uploadToCloudinary(file: File, resourceType: "video" | "raw" | "image", onProgress: (progress: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const uploadUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`;
    
    console.log(`[Cloudinary] Starting upload:`, {
      cloudName: CLOUDINARY_CLOUD_NAME,
      uploadPreset: CLOUDINARY_UPLOAD_PRESET,
      resourceType,
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type
    });

    xhr.open("POST", uploadUrl);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        const percentage = Math.round((event.loaded * 100) / event.total);
        onProgress(percentage);
      }
    };

    xhr.onload = () => {
      if (xhr.status === 200) {
        try {
          const response = JSON.parse(xhr.responseText);
          console.log(`[Cloudinary] Upload successful:`, response.secure_url);
          resolve(response.secure_url);
        } catch (parseError) {
          console.error(`[Cloudinary] Failed to parse response:`, xhr.responseText);
          reject(new Error("Invalid response from Cloudinary"));
        }
      } else {
        console.error(`[Cloudinary] Upload failed (${xhr.status}):`, xhr.responseText);
        reject(new Error(`Upload failed (${xhr.status}): ${xhr.responseText}`));
      }
    };

    xhr.onerror = (err) => {
      console.error(`[Cloudinary] Network error:`, err);
      reject(new Error("Network error during upload"));
    };

    xhr.ontimeout = () => {
      console.error(`[Cloudinary] Upload timeout`);
      reject(new Error("Upload timeout"));
    };

    xhr.timeout = 300000; // 5 minute timeout

    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
    xhr.send(formData);
  });
}

export async function uploadVideoToCloudinary(file: File, onProgress: (progress: number) => void): Promise<string> {
  try {
    return await uploadToCloudinary(file, "video", onProgress);
  } catch (error) {
    console.error(`[Cloudinary] uploadVideoToCloudinary error:`, error);
    throw error;
  }
}

export async function uploadFileToCloudinary(file: File, onProgress: (progress: number) => void): Promise<string> {
  try {
    return await uploadToCloudinary(file, "raw", onProgress);
  } catch (error) {
    console.error(`[Cloudinary] uploadFileToCloudinary error:`, error);
    throw error;
  }
}

export async function uploadImageToCloudinary(file: File, onProgress: (progress: number) => void): Promise<string> {
  try {
    return await uploadToCloudinary(file, "image", onProgress);
  } catch (error) {
    console.error(`[Cloudinary] uploadImageToCloudinary error:`, error);
    throw error;
  }
}

export function getFileResourceType(file: File): "video" | "raw" | "image" {
  const mimeType = file.type;
  if (mimeType.startsWith("video/")) return "video";
  if (mimeType.startsWith("image/")) return "image";
  return "raw";
}