import React, { useState, useCallback } from "react";
import { motion } from "framer-motion";
import { useLanguage } from "../contexts/LanguageContext";
import { ACADEMIC_SYSTS } from "../../constants/systems";
import { buildRouteId, parseRouteId, getContentLevel, getSystemLabels, getGradeLabels } from "../../constants/systems";
import { TitleSparkle } from "../LevelPage";
import { FaintArt } from "../LevelPage";

type Step = "system" | "grade";

interface ChooseLevelSectionProps {
  onSelect: (systemId: string, gradeId: string) => void;
  onNavigate: (page: string, id?: string) => void;
}

export const ChooseLevelSection = ({ onSelect, onNavigate }: ChooseLevelSectionProps) => {
  const { language, t, dir } = useLanguage();
  const [step, setStep] = useState<Step>("system");
  const [selectedSystem, setSelectedSystem] = useState<string | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<string | null>(null);

  // Check if we have a composite route id (e.g., from LevelPage navigation)
  const routeId = parseRouteId(selectedSystem ? `${selectedSystem}-${selectedGrade || ""}` : "");

  // If there's a legacy routeId (1, 2, 3), treat as general system
  const isLegacyRoute = routeId ? parseRouteId(`${routeId}-1`) !== null && routeId === "1" || routeId === "2" || routeId === "3" : false;

  // Determine if we should auto-select based on verified profile
  // This would check academicLevelVerified against the systems

  const systems = ACADEMIC_SYSTEMS;

  const handleSystemClick = (systemId: string) => {
    setSelectedSystem(systemId);
    setStep("grade");
  };

  const handleGradeClick = (gradeId: string) => {
    setSelectedGrade(gradeId);
    onSelect(systemId, gradeId);
    onNavigate("level", buildRouteId(systemId, gradeId));
  };

  const handleBackClick = () => {
    setStep("system");
    setSelectedSystem(null);
    setSelectedGrade(null);
  };

  // If step is "grade" but we have no selection yet (e.g., from route), try to auto-select
  useCallback(() => {
    if (step === "grade" && !selectedSystem && routeId) {
      const parsed = parseRouteId(routeId);
      if (parsed) {
        setSelectedSystem(parsed.systemId);
        setSelectedGrade(parsed.gradeId);
      }
    }
  }, [step, selectedSystem, routeId]);

  // Effect to parse route on mount
  React.useEffect(() => {
    if (routeId) {
      const parsed = parseRouteId(routeId);
      if (parsed) {
        setSelectedSystem(parsed.systemId);
        setSelectedGrade(parsed.gradeId);
      }
    }
  }, [routeId]);

  const systemCards = systems.map((system) => ({
    ...system,
    label: getSystemLabels(system.id, language === "ar" ? "ar" : "en").title,
    badge: getSystemLabels(system.id, language === "ar" ? "ar" : "en").badge,
  }));

  const gradesForSystem = selectedSystem
    ? systems.find((s) => s.id === selectedSystem)?.grades ?? []
    : [];

  return (
    <div className="relative pt-12 pb-6">
      <TitleSparkle className="h-7 w-7 sm:h-9 sm:w-9 text-amber-400" />
      <TitleSparkle className="absolute -top-3 -right-2 h-3.5 w-3.5 text-amber-300/80" />
      <span className="absolute -bottom-2 -left-3 h-2 w-2 rounded-full bg-amber-300/70" />
      <h2 className="text-3xl font-black leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[44px]">
        {t("home.chooseLevel")}{" "}
        <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 bg-clip-text text-transparent">
          {t("home.chooseLevelHighlight")}
        </span>
      </h2>
      <p className="mx-auto mt-4 max-w-3xl text-base text-slate-500 sm:text-lg">
        {t("home.chooseLevelDesc")}
      </p>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {systemCards.map((system) => (
          <motion.div
            key={system.id}
            whileHover={{ y: -10 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => handleSystemClick(system.id)}
            className={`group relative cursor-pointer overflow-hidden rounded-[28px] border border-white/70 bg-white/70 p-7 shadow-[inset_0_2px_8px_rgba(255,255,255,0.75),0_14px_34px_rgba(15,23,42,0.10)] backdrop-blur-xl transition-all duration-300 hover:shadow-[inset_0_2px_8px_rgba(255,255,255,0.85),0_24px_56px_rgba(15,23,42,0.16)] sm:p-8 ${step === "grade" && selectedSystem === system.id ? "ring-2 ring-amber-400" : ""}`}
          >
            <FaintArt type="school" color="#3b82f6" />
            <div className="relative z-10 mt-2 flex justify-center">
              <motion.div
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 3.5 + systemCards.indexOf(system) * 0.6, repeat: Infinity, ease: "easeInOut" }}
                className="relative h-40 w-40"
              >
                <motion.div
                  animate={{ opacity: [0.35, 0.65, 0.35], scale: [1, 1.12, 1] }}
                  transition={{ duration: 3.5 + systemCards.indexOf(system) * 0.6, repeat: Infinity, ease: "easeInOut" }}
                  className={`absolute inset-3 rounded-full blur-2xl ${system.glow || "bg-blue-400/40"}`}
                />
                <div className="relative h-full w-full">
                  <system.icon />
                </div>
              </motion.div>
            </div>
            <h3 className="relative z-10 mt-5 text-center text-2xl font-extrabold tracking-tight text-slate-900">
              {system.label}
            </h3>
            <p className="relative z-10 mt-2 text-center text-sm leading-relaxed text-slate-500">
              {t(`home.system${system.id}`)}
            </p>

            {/* Badge showing selected state */}
            {step === "grade" && selectedSystem === system.id && (
              <div className="relative z-10 mt-2">
                <span className="inline-flex items-center rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold px-2 py-1 rounded-flex items-center gap-1.5">
                  {t("home.yourLevel")}
                </span>
              </div>
            )}
          </motion.div>
        ))}
      </div>

      {step === "grade" && selectedSystem && (
        <div className="mt-8">
          {/* Back button */}
          <motion.button
            whileHover={{ y: -6 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleBackClick}
            className="flex w-full items-center justify-center gap-2.5 rounded-full px-5 py-3.5 text-sm font-bold text-white shadow-lg transition-all duration-300 hover:shadow-xl active:scale-[0.97] bg-gradient-to-r from-sky-400 to-blue-500 hover:from-blue-500 hover:to-blue-600"
          >
            <span>{t("home.backToSystems")}</span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-sm">
              <svg
                className="h-3.5 w-3.5 text-blue-600 transition-transform duration-300 group-hover:translate-x-0.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </span>
          </motion.button>

          {/* Grade cards */}
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {gradesForSystem.map((gradeId) => {
              const gradeLabel = getGradeLabels(gradeId, selectedSystem!, language === "ar" ? "ar" : "en");
              return (
                <motion.div
                  key={gradeId}
                  whileHover={{ y: -6 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => handleGradeClick(gradeId)}
                  className={`group relative cursor-pointer overflow-hidden rounded-[20px] border border-white/70 bg-white/70 p-5 shadow-[inset_0_2px_8px_rgba(255,255,255,0.75),0_14px_34px_rgba(15,23,42,0.10)] backdrop-blur-xl transition-all duration-300 hover:shadow-[inset_0_2px_8px_rgba(255,255,255,0.85),0_24px_56px_rgba(15,23,42,0.16)] sm:p-6 ${selectedGrade === gradeId ? "ring-2 ring-amber-400" : ""}`}
                >
                  <FaintArt type="book" color="#10b981" />
                  <div className="relative z-10 mt-2 flex justify-center">
                    <motion.div
                      animate={{ y: [0, -6, 0] }}
                      transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                      className="relative h-32 w-32"
                    >
                      <motion.div
                        animate={{ opacity: [0.35, 0.65, 0.35], scale: [1, 1.12, 1] }}
                        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                        className={`absolute inset-2 rounded-full blur-2xl ${getSystemLabels(selectedSystem!, language === "ar" ? "ar" : "en").glow || "bg-blue-400/40"}`}
                      />
                      <div className="relative h-full w-full">
                        {systemIcons[gradeId as keyof typeof systemIcons]}
                      </div>
                    </motion.div>
                  </div>
                  <h3 className="relative z-10 mt-3 text-center text-xl font-extrabold tracking-tight text-slate-900">
                    {gradeLabel.title}
                  </h3>
                  <p className="relative z-10 mt-2 text-center text-sm leading-relaxed text-slate-500">
                    {gradeLabel.description}
                  </p>
                </motion.div>
              );
            })}
          </div>

          {/* System badge */}
          <div className="mt-6 p-4 rounded-2xl bg-gradient-to-r from-[systemColor(selectedSystem)] to-[lighter([systemColor(selectedSystem)])] text-center">
            <h3 className="text-xl font-bold text-white">
              {getSystemLabels(selectedSystem!, language === "ar" ? "ar" : "en").title}
            </h3>
            <p className="text-sm text-white/80 mt-1">
              {t(`home.grade${selectedGrade}`)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

// Simple icon mapping for grades
const systemIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  "1": require("lucide-react").School,
  "2": require("lucide-react").BookOpen,
  "3": require("lucide-react").GraduationCap,
};