import { useAuth } from "../contexts/AuthContext";

export const DevRoleToggle = () => {
  const { devRoleOverride, toggleDevRole, isAdmin } = useAuth();

  if (!import.meta.env.DEV) return null;

  const mode = devRoleOverride ?? "real";
  const colorMap = {
    real: "bg-slate-700 text-slate-300 border-slate-500",
    admin: "bg-violet-600 text-white border-violet-400",
    student: "bg-amber-500 text-slate-900 dark:text-slate-100 border-amber-300 dark:border-amber-500/40",
  };
  const labelMap = {
    real: `🏛️ Real (${isAdmin ? "Admin" : "Student"})`,
    admin: "👑 ADMIN MODE",
    student: "🎓 STUDENT MODE",
  };

  return (
    <div className="fixed bottom-6 right-6 z-[99998] flex flex-col items-end gap-2">
      <div className="bg-slate-900/90 backdrop-blur border border-slate-700 rounded-xl px-3 py-1.5 text-[10px] text-slate-400 dark:text-slate-500 font-mono shadow-lg dark:shadow-none">
        DEV ROLE TOGGLE
      </div>
      <button
        onClick={toggleDevRole}
        title="Click to cycle: Real → Student → Admin → Real"
        className={`px-4 py-2.5 rounded-2xl text-xs font-black border-2 shadow-lg transition-all cursor-pointer hover:scale-105 active:scale-95 ${colorMap[mode]}`}
      >
        {labelMap[mode]}
      </button>
    </div>
  );
};
