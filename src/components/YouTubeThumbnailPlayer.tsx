import { useState } from "react";
import { Play } from "lucide-react";
import { getYouTubeVideoId } from "../utils/youtube";
import { useLanguage } from "../contexts/LanguageContext";

interface YouTubeThumbnailPlayerProps {
  videoUrl: string;
  title?: string;
  className?: string;
  onPlay?: () => void;
}

export default function YouTubeThumbnailPlayer({
  videoUrl,
  title,
  className = "aspect-video w-full rounded-xl overflow-hidden",
  onPlay,
}: YouTubeThumbnailPlayerProps) {
  const { language, t, dir } = useLanguage();
  const [isPlaying, setIsPlaying] = useState(false);

  const resolvedTitle = title || (language === "ar" ? "فيديو" : "Video");

  const videoId = getYouTubeVideoId(videoUrl);

  const handlePlay = () => {
    if (onPlay) {
      onPlay();
    } else if (videoId) {
      setIsPlaying(true);
    }
  };

  if (!videoId) {
    return (
      <div className={`${className} bg-black`}>
        <video controls className="w-full h-full object-cover">
          <source src={videoUrl} type="video/mp4" />
        </video>
      </div>
    );
  }

  if (isPlaying) {
    return (
      <div className={className}>
        <iframe
          src={`https://www.youtube.com/embed/${videoId}?autoplay=1&modestbranding=1&rel=0`}
          title={resolvedTitle}
          className="w-full h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <div
      className={`${className} relative cursor-pointer group`}
      onClick={handlePlay}
    >
      <img
        src={`https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`}
        alt={resolvedTitle}
        className="w-full h-full object-cover"
        onError={(e) => {
          const img = e.target as HTMLImageElement;
          if (!img.src.includes("hqdefault")) {
            img.src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
          }
        }}
        loading="lazy"
      />
      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-all duration-300" />
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-16 h-16 bg-white/20 dark:bg-white/[0.06] backdrop-blur-md rounded-full flex items-center justify-center transition-all duration-300 hover:scale-110 group-hover:bg-white/30 dark:group-hover:bg-white/[0.06] shadow-lg dark:shadow-none shadow-black/20">
          <Play className="w-8 h-8 text-white ml-0.5" />
        </div>
      </div>
    </div>
  );
}
