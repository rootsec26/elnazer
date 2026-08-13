import { useNavigate, useSearchParams } from "react-router-dom";
import { SubjectsGrid } from "../components/SubjectsGrid";

interface SubjectsPageProps {
  onNavigate?: (page: string, id?: string) => void;
}

function SubjectsPage({ onNavigate }: SubjectsPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const level = searchParams.get("level");

  const handleSubjectClick = (subjectName: string) => {
    const levelQuery = level ? `?level=${encodeURIComponent(level)}` : "";
    navigate(`/subjects/${encodeURIComponent(subjectName)}${levelQuery}`);
  };

  return (
    <div className="space-y-8">
      {/* Hero Banner with exact matching background */}
      <div className="w-full bg-[#13102c] rounded-3xl p-6 md:p-10 mb-8 relative overflow-hidden shadow-xl border border-purple-900/30 flex items-center justify-between min-h-[240px]">

        {/* Left Section Text & CTA */}
        <div className="max-w-md z-10 space-y-4">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-purple-300 bg-purple-900/50 border border-purple-500/30 px-3 py-1 rounded-full uppercase tracking-wider">
            ✦ Explore &amp; Learn
          </span>

          <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight">
            English <span className="text-purple-400">Subjects</span>
          </h1>

          <p className="text-xs font-medium text-slate-300 leading-relaxed">
            Choose a subject to explore English learning materials carefully designed for your success.
          </p>

          <div className="pt-2">
            <button
              onClick={() => navigate('/courses')}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs px-6 py-3 rounded-2xl shadow-lg shadow-purple-600/30 transition-all cursor-pointer hover:scale-105"
            >
              Start Learning →
            </button>
          </div>
        </div>

        {/* Right Side - Seamless Edge-to-Edge Photo with Fade Mask */}
        <div className="hidden md:flex absolute right-0 top-0 bottom-0 w-1/2 h-full items-center justify-end overflow-hidden rounded-r-3xl pointer-events-none pr-4">
          
          {/* Masked Wrapper for Smooth Edge Fade */}
          <div 
            className="h-full w-full flex items-center justify-end"
            style={{
              WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,1) 60%, rgba(0,0,0,0) 100%)',
              maskImage: 'linear-gradient(to left, rgba(0,0,0,1) 60%, rgba(0,0,0,0) 100%)',
            }}
          >
            <img 
              src="/news.png" 
              alt="User Sunset Portrait with Mosque" 
              className="h-full w-full object-cover object-right z-0"
            />
          </div>
          
          {/* Ambient Purple Glow Behind Masked Image (optional, for extra depth) */}
          <div className="absolute right-10 top-1/2 -translate-y-1/2 w-56 h-56 bg-purple-600/15 rounded-full blur-3xl -z-10" />

        </div>

      </div>

      {/* Subjects Container & Card Grid */}
      <div className="w-full bg-slate-50/60 border border-slate-200/60 rounded-3xl p-6 md:p-8 min-h-[300px]">
        <SubjectsGrid onSubjectClick={handleSubjectClick} />
      </div>
    </div>
  );
}

export default SubjectsPage;