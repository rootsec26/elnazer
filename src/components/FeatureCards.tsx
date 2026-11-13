import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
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
      icon: "🎥",
      iconBg: "bg-rose-50 dark:bg-rose-500/10 dark:bg-rose-500/10",
      btnBg: "bg-[#FF4757]",
      textColor: "text-[#FF4757] dark:text-rose-400",
      glow: "group-hover:shadow-rose-200/60",
      route: "/courses",
    },
    {
      id: "files",
      title: t("features.filesTitle"),
      subtitle: t("features.filesSub"),
      icon: "📄",
      iconBg: "bg-blue-50 dark:bg-blue-500/10 dark:bg-blue-500/10",
      btnBg: "bg-[#1E66F5]",
      textColor: "text-[#1E66F5] dark:text-blue-400",
      glow: "group-hover:shadow-blue-200/60",
      route: "/subjects",
    },
    {
      id: "quizzes",
      title: t("features.quizzesTitle"),
      subtitle: t("features.quizzesSub"),
      icon: "📋",
      iconBg: "bg-emerald-50 dark:bg-emerald-500/10 dark:bg-emerald-500/10",
      btnBg: "bg-[#00B894]",
      textColor: "text-[#00B894] dark:text-emerald-400",
      glow: "group-hover:shadow-emerald-200/60",
      route: "/quizzes",
    },
    {
      id: "certificates",
      title: t("features.certsTitle"),
      subtitle: t("features.certsSub"),
      icon: "🎓",
      iconBg: "bg-purple-50 dark:bg-purple-500/10 dark:bg-purple-500/10",
      btnBg: "bg-[#8E44AD]",
      textColor: "text-[#8E44AD] dark:text-purple-300 dark:text-purple-400",
      glow: "group-hover:shadow-purple-200/60",
      route: "/profile",
    },
  ];

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-40px" }}
      className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-5 max-w-7xl mx-auto my-4 sm:my-6 px-4"
    >
      {cards.map((card) => (
        <motion.div
          key={card.id}
          variants={fadeUp}
          whileHover={{ y: -8, transition: springTransition }}
          whileTap={{ scale: 0.96 }}
          onClick={() => navigate(card.route)}
          className={`bg-card rounded-2xl sm:rounded-[2rem] p-3.5 sm:p-6 border border-border shadow-sm hover:shadow-xl ${card.glow} transition-shadow duration-300 cursor-pointer flex flex-col justify-between h-36 sm:h-44 group relative overflow-hidden`}
        >
          {/* Shine sweep on hover */}
          <div className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/50 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full dark:via-white/10" />

          <div className="flex items-center justify-between relative">
            <motion.div
              whileHover={{ rotate: [0, -10, 10, 0], scale: 1.15 }}
              transition={{ duration: 0.45 }}
              className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl ${card.iconBg} flex items-center justify-center text-lg sm:text-xl`}
            >
              {card.icon}
            </motion.div>
            <motion.button
              onClick={(e) => {
                e.stopPropagation();
                navigate(card.route);
              }}
              whileHover={{ scale: 1.15, rotate: -45 }}
              whileTap={{ scale: 0.9 }}
              transition={springTransition}
              className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full ${card.btnBg} text-white flex items-center justify-center text-xs sm:text-sm shadow-sm`}
            >
              →
            </motion.button>
          </div>
          <div className="relative">
            <h3 className="text-sm sm:text-lg font-bold sm:font-extrabold text-foreground leading-tight group-hover:text-slate-800 dark:group-hover:text-foreground dark:group-hover:text-foreground">
              {card.title}
            </h3>
            <p className={`text-[10px] sm:text-xs font-bold ${card.textColor} mt-0.5 sm:mt-1`}>
              {card.subtitle}
            </p>
          </div>
        </motion.div>
      ))}
    </motion.div>
  );
};
