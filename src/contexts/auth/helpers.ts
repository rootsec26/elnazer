import type { User } from "@supabase/supabase-js";

// Helper to extract display name from user metadata or email
export function getUserDisplayName(u: User): string {
  return (
    u.user_metadata?.display_name ||
    u.user_metadata?.name ||
    u.email?.split("@")[0] ||
    "User"
  );
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      // Remove the data URL prefix — callers expect raw base64
      resolve((reader.result as string).split(",")[1]);
    };
    reader.onerror = (error) => reject(error);
  });
}
