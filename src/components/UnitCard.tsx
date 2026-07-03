import { Link } from "react-router-dom";
import { BookOpen, Play, FileText, Award } from "lucide-react";

interface UnitCardProps {
  unit: any;
  levelId: string | undefined;
  backgroundImageUrl?: string;
}

export default function UnitCard({ unit, levelId, backgroundImageUrl }: UnitCardProps) {
  const stats = {
    videos: unit.video_count || 0,
    files: unit.file_count || 0,
    quizzes: unit.quiz_count || 0,
  };

  return (
    <Link
      to={`/level/${levelId}/unit/${unit?.id}`}
      className="flex flex-col h-full group"
    >
      <div className="bg-zinc-900/40 backdrop-blur-md border border-zinc-800/60 rounded-2xl p-6 transition-all duration-300 hover:-translate-y-1 hover:bg-zinc-900/60 hover:border-indigo-500/40 hover:shadow-[0_0_30px_rgba(99,102,241,0.1)] h-full flex flex-col">
        {/* Unit Icon */}
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-violet-500/10 border border-indigo-500/20 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
          <BookOpen className="w-7 h-7 text-indigo-400" />
        </div>

        {/* Title & Badge */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3 className="text-zinc-100 font-bold text-xl leading-snug group-hover:text-white transition-colors">
            {unit.title}
          </h3>
          <span className="inline-block bg-indigo-500/10 text-indigo-400 text-xs px-2.5 py-1 rounded-full border border-indigo-500/20 font-medium shrink-0">
            Unit
          </span>
        </div>

        {/* Description */}
        {unit.description ? (
          <p className="text-zinc-400 text-sm leading-relaxed flex-grow line-clamp-2">
            {unit.description}
          </p>
        ) : (
          <p className="text-zinc-500 text-sm italic flex-grow">
            No description provided.
          </p>
        )}

        {/* Stats Bar */}
        <div className="flex items-center gap-3 mt-5 pt-4 border-t border-zinc-800/60">
          <div className="flex items-center gap-1.5">
            <div className="p-1.5 rounded-lg bg-blue-500/10">
              <Play className="w-3.5 h-3.5 text-blue-400" />
            </div>
            <span className="text-xs text-zinc-400 font-medium">
              {stats.videos} Videos
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="p-1.5 rounded-lg bg-emerald-500/10">
              <FileText className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <span className="text-xs text-zinc-400 font-medium">
              {stats.files} Booklets
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="p-1.5 rounded-lg bg-amber-500/10">
              <Award className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <span className="text-xs text-zinc-400 font-medium">
              {stats.quizzes} Quizzes
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
