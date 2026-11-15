import { User, Camera, Loader2 } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useState, useRef } from "react";
import toast from "react-hot-toast";

interface AdminProfileImageProps {
  size?: "sm" | "md" | "lg" | "xl" | "2xl";
  className?: string;
  showIcon?: boolean;
  editable?: boolean;
}

export function AdminProfileImage({
  size = "md",
  className = "",
  showIcon = true,
  editable = false,
}: AdminProfileImageProps) {
  const { isAdmin, avatarUrl, updateAvatar } = useAuth();
  const [isUploading, setIsUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (file: File) => {
    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file only (JPG, PNG, WebP).");
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image size must be under 5 MB.");
      return;
    }

    setIsUploading(true);
    try {
      await updateAvatar(file);
      // updateAvatar already calls setAvatarUrl internally — no refresh needed
      toast.success("Profile photo updated successfully!");
    } catch (error: any) {
      console.error("Error uploading avatar:", error);
      const msg = error?.message || "Unknown error";
      if (msg.includes("storage") || msg.includes("bucket") || msg.includes("RLS") || msg.includes("permission")) {
        toast.error("Upload permission denied. Please contact the administrator.");
      } else if (msg.includes("fetch") || msg.includes("network")) {
        toast.error("Network error. Please check your connection and try again.");
      } else {
        toast.error("Failed to upload photo: " + msg);
      }
    } finally {
      setIsUploading(false);
      // Reset input so the same file can be re-selected
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const sizeClasses: Record<string, string> = {
    sm: "w-8 h-8",
    md: "w-12 h-12",
    lg: "w-16 h-16",
    xl: "w-20 h-20",
    "2xl": "w-24 h-24",
  };

  const iconSizeClasses: Record<string, string> = {
    sm: "w-4 h-4",
    md: "w-6 h-6",
    lg: "w-8 h-8",
    xl: "w-10 h-10",
    "2xl": "w-12 h-12",
  };

  return (
    <div className={`relative ${sizeClasses[size] ?? "w-12 h-12"} rounded-full ${className}`}>
      <div
        className={`w-full h-full rounded-full flex items-center justify-center relative overflow-hidden ${
          isAdmin
            ? "bg-gradient-to-br from-blue-500 to-blue-600 shadow-[0_0_15px_rgba(59,130,246,0.6)] border-2 border-blue-400"
            : "bg-gray-700"
        } ${editable ? "cursor-pointer" : ""}`}
        onClick={() => editable && !isUploading && inputRef.current?.click()}
        title={editable ? "Click to update photo" : undefined}
      >
        {/* Avatar Image — updates instantly via React state */}
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt="Profile"
            className="w-full h-full object-cover rounded-full"
            // Force reload if URL contains a cache-buster
            key={avatarUrl}
          />
        ) : (
          showIcon && (
            <User className={`${iconSizeClasses[size] ?? "w-6 h-6"} text-white`} />
          )
        )}

        {/* Admin pulse ring */}
        {isAdmin && !isUploading && (
          <>
            <div className="absolute inset-0 rounded-full border-2 border-blue-400 animate-ping opacity-20 pointer-events-none" />
            <div className="absolute inset-0 rounded-full bg-blue-400/10 animate-pulse pointer-events-none" />
          </>
        )}

        {/* Hover overlay (editable mode) */}
        {editable && !isUploading && (
          <div className="absolute inset-0 bg-black/50 rounded-full flex flex-col items-center justify-center opacity-0 hover:opacity-100 transition-opacity gap-1 pointer-events-none">
            <Camera className="w-5 h-5 text-white" />
            <span className="text-white text-[9px] font-semibold">Update</span>
          </div>
        )}

        {/* Upload spinner */}
        {isUploading && (
          <div className="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-white animate-spin" />
          </div>
        )}
      </div>

      {/* Camera badge (editable mode) */}
      {editable && !isUploading && (
        <button
          onClick={() => inputRef.current?.click()}
          className="absolute -bottom-1 -right-1 w-6 h-6 bg-brand-gold rounded-full flex items-center justify-center border-2 border-[#0a0a0a] shadow-md dark:shadow-none z-10 hover:bg-brand-gold-bright transition-colors"
          title="Upload photo"
        >
          <Camera className="w-3 h-3 text-black" />
        </button>
      )}

      {/* Hidden file input */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        disabled={!editable || isUploading}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelect(file);
        }}
      />
    </div>
  );
}
