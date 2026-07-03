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
    // Navigate to subject page with encoded subject name and level query param if present
    const levelQuery = level ? `?level=${encodeURIComponent(level)}` : "";
    navigate(`/subjects/${encodeURIComponent(subjectName)}${levelQuery}`);
  };
  return (
    <div className="space-y-8">
      {/* Hero Banner with Photo */}
      <div className="relative rounded-2xl overflow-hidden">
        <img
          src="/alnazer_photo.jpg.jpeg"
          alt="Al-Nazer English Platform"
          className="w-full h-32 sm:h-48 object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/40 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6">
          <h1 className="text-xl sm:text-3xl font-bold text-white mb-1">
            English Subjects
          </h1>
          <p className="text-white/90 text-sm sm:text-base">
            {level ? (
              <>Select a subject to view content for <span className="font-bold text-brand-gold">{level}</span></>
            ) : (
              "Choose a subject to explore English learning materials"
            )}
          </p>
        </div>
      </div>

      <div className="modern-card p-6 sm:p-8">
        <SubjectsGrid onSubjectClick={handleSubjectClick} />
      </div>
    </div>
  );
}

export default SubjectsPage;
