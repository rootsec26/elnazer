import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Users,
  FileText,
  ClipboardCheck,
  GraduationCap,
  ArrowLeft,
} from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";
import {
  fadeUp,
  staggerContainer,
  springTransition,
} from "../lib/animations";

export const FeatureCards = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();

  const cards = [
    {
      id: "videos",
      title: t("features.videoTitle"),
      subtitle: t("features.videoSub"),
      icon: Users,
      iconBox: "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
      color: "#8B5CF6",
      route: "/courses",
    },
    {
      id: "files",
      title: t("features.filesTitle"),
      subtitle: t("features.filesSub"),
      icon: FileText,
      iconBox: "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
      color: "#3B82F6",
      route: "/subjects",
    },
    {
      id: "quizzes",
      title: t("features.quizzesTitle"),
      subtitle: t("features.quizzesSub"),
      icon: ClipboardCheck,
      iconBox: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
      color: "#10B981",
      route: "/quizzes",
    },
    {
      id: "certificates",
      title: t("features.certsTitle"),
      subtitle: t("features.certsSub"),
      icon: GraduationCap,
      iconBox: "bg-blue-100 text-blue-500 dark:bg-blue-500/15 dark:text-blue-300",
      color: "#0EA5E9",
      route: "/profile",
    },
  ];

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-40px" }}
      className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 max-w-6xl mx-auto px-3 sm:px-6 pt-3 sm:pt-8"
    >
      {cards.map((card) => (
        <motion.div
          key={card.id}
          variants={fadeUp}
          whileHover={{ y: -6, scale: 1.02, transition: springTransition }}
          whileTap={{ scale: 0.97 }}
          onClick={() => navigate(card.route)}
          style={{ "--card-color": card.color } as React.CSSProperties}
          className="feature-card group relative cursor-pointer flex items-center gap-3 sm:gap-4 h-[76px] sm:h-[92px] rounded-[20px] sm:rounded-[22px] border border-slate-200/70 bg-white/70 backdrop-blur-md px-3.5 sm:px-5 shadow-[0_6px_20px_rgba(15,23,42,0.05)] transition-all duration-300 dark:border-white/10 dark:bg-white/[0.05] dark:shadow-[0_6px_20px_rgba(0,0,0,0.3)]"
        >
          {/* Icon — rounded square on the inline-start (right in RTL) */}
          <div
            className={`fc-icon-box shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-[14px] ${card.iconBox} flex items-center justify-center shadow-sm transition-transform duration-300`}
          >
            <card.icon className="w-[18px] h-[18px] sm:w-6 sm:h-6" strokeWidth={2.2} />
          </div>

          {/* Title + subtitle */}
          <div className="min-w-0 flex-1">
            <h3 className="fc-title text-[12px] sm:text-[15px] font-extrabold leading-tight truncate text-[#0B1F4B] dark:text-[#F1F5FF] transition-colors duration-300">
              {card.title}
            </h3>
            <p className="fc-sub text-[10px] sm:text-[11px] font-semibold mt-0.5 truncate text-[#6B7A99] dark:text-[#9AA8C7] transition-colors duration-300">
              {card.subtitle}
            </p>
          </div>

          {/* Small gray arrow pill on the inline-end (left in RTL) */}
          <div className="fc-arrow hidden sm:flex shrink-0 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 border border-slate-200/70 items-center justify-center transition-all duration-300 dark:bg-white/5 dark:border-white/10">
            <ArrowLeft className="fc-arrow-icon w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 transition-all duration-300 dark:text-slate-400" />
          </div>
        </motion.div>
      ))}
    </motion.div>
  );
};
