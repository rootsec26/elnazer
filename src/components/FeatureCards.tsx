import React from "react";
import { useNavigate } from "react-router-dom";

export const FeatureCards = () => {
  const navigate = useNavigate();

  const cards = [
    {
      id: "videos",
      title: "Video Lessons",
      subtitle: "HD tutorials",
      icon: "🎥",
      iconBg: "bg-rose-50",
      btnBg: "bg-[#FF4757]",
      textColor: "text-[#FF4757]",
      route: "/courses",
    },
    {
      id: "files",
      title: "Study Files",
      subtitle: "PDFs & Docs",
      icon: "📄",
      iconBg: "bg-blue-50",
      btnBg: "bg-[#1E66F5]",
      textColor: "text-[#1E66F5]",
      route: "/subjects",
    },
    {
      id: "quizzes",
      title: "Quizzes",
      subtitle: "Online exams",
      icon: "📋",
      iconBg: "bg-emerald-50",
      btnBg: "bg-[#00B894]",
      textColor: "text-[#00B894]",
      route: "/quizzes",
    },
    {
      id: "certificates",
      title: "Certificates",
      subtitle: "Earn rewards",
      icon: "🎓",
      iconBg: "bg-purple-50",
      btnBg: "bg-[#8E44AD]",
      textColor: "text-[#8E44AD]",
      route: "/profile",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 max-w-7xl mx-auto my-6 px-4">
      {cards.map((card) => (
        <div
          key={card.id}
          onClick={() => navigate(card.route)}
          className="bg-white rounded-[2rem] p-6 border border-slate-100/80 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between h-44 group"
        >
          <div className="flex items-center justify-between">
            <div className={`w-12 h-12 rounded-2xl ${card.iconBg} flex items-center justify-center text-xl`}>
              {card.icon}
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                navigate(card.route);
              }}
              className={`w-9 h-9 rounded-full ${card.btnBg} text-white flex items-center justify-center text-sm shadow-sm group-hover:scale-110 transition-transform`}
            >
              →
            </button>
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-slate-900 leading-tight group-hover:text-slate-800">
              {card.title}
            </h3>
            <p className={`text-xs font-bold ${card.textColor} mt-1`}>
              {card.subtitle}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
};