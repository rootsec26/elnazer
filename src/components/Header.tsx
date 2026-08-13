import {
  Plus,
  Shield,
  LogOut,
  Sun,
  Moon,
  User,
  Menu,
  X,
  GraduationCap,
  FileText,
  ArrowLeft,
  Trophy,
  AlertTriangle,
} from "lucide-react";
import React, { useState, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { useNavigate, useLocation } from "react-router-dom";
import { NotificationBell } from "./NotificationBell";
import { supabase } from "../lib/supabase";

export const Header = React.memo(function Header() {
  const { user, isAdmin, isAdminLoading, adminRole, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [mistakesCount, setMistakesCount] = useState<number>(0);
  const navigate = useNavigate();
  const location = useLocation();

  const currentPage =
    location.pathname === "/" ? "home" : location.pathname.substring(1);

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate("/");
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  const fetchMistakesCount = async () => {
    if (!user) return;
    try {
      const { count, error } = await supabase
        .from("student_mistakes")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("resolved", false);
      if (error) throw error;
      setMistakesCount(count ?? 0);
    } catch (err) {
      console.error("Failed to fetch mistakes count:", err);
    }
  };

  useEffect(() => {
    fetchMistakesCount();
  }, [user]);

  const handleNavigate = (page: string, id?: string) => {
    navigate(id ? `/${page}/${id}` : `/${page}`);
    setIsMobileMenuOpen(false);
  };

  const navLinkClass = (page: string) => {
    const isActive = currentPage === page;
    return `px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
      isActive
        ? "bg-white text-purple-700 shadow-sm"
        : "text-slate-500 hover:text-slate-900"
    }`;
  };

  return (
    <header className="w-full max-w-7xl mx-auto px-4 py-3 sticky top-0 z-50">
      <nav className="bg-white/95 backdrop-blur-md border border-slate-100 rounded-full px-6 py-2.5 shadow-md shadow-purple-900/5 flex items-center justify-between">
        <div
          onClick={() => navigate("/")}
          className="flex items-center gap-2 cursor-pointer"
        >
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-amber-400 to-amber-200 flex items-center justify-center text-base shadow-sm">
            📖
          </div>
          <div>
            <span className="font-black text-slate-900 text-sm leading-none block">
              Al-Nazir
            </span>
            <span className="text-[10px] text-slate-400 font-semibold leading-none block">
              English Platform
            </span>
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-1 bg-slate-50/80 p-1 rounded-full border border-slate-100">
          <button onClick={() => handleNavigate("home")} className={navLinkClass("home")}>
            Home
          </button>
          <button onClick={() => handleNavigate("news")} className={navLinkClass("news")}>
            News
          </button>
          <button onClick={() => handleNavigate("subjects")} className={navLinkClass("subjects")}>
            Subjects
          </button>
          <button onClick={() => handleNavigate("courses")} className={navLinkClass("courses")}>
            Courses
          </button>
          <button onClick={() => handleNavigate("quizzes")} className={navLinkClass("quizzes")}>
            Quizzes
          </button>
          <button onClick={() => handleNavigate("monthly-leaderboard")} className={navLinkClass("monthly-leaderboard")}>
            🏆 Leaderboard
          </button>
        </div>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <button
                onClick={() => handleNavigate("add")}
                className="hidden md:flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-purple-600 bg-slate-50 hover:bg-purple-50 px-3.5 py-1.5 rounded-full border border-slate-200/60 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Summary
              </button>

              {isAdmin && (
                <button
                  onClick={() => handleNavigate("admin")}
                  className="hidden lg:flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-purple-600 bg-slate-50 hover:bg-purple-50 px-3.5 py-1.5 rounded-full border border-slate-200/60 transition-all cursor-pointer"
                >
                  🛡️ Admin
                </button>
              )}

              <button
                onClick={() => handleNavigate("profile")}
                className="hidden lg:flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3.5 py-1.5 rounded-full transition-all cursor-pointer"
              >
                👤 Profile
              </button>

              {/* Mistakes Tracker Badge */}
              <button
                onClick={() => navigate("/mistakes")}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 text-xs font-bold transition-all shadow-sm cursor-pointer"
                title="View Pending Mistakes"
              >
                <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>{mistakesCount} Mistakes</span>
              </button>

              <button
                onClick={handleSignOut}
                className="hidden md:flex items-center gap-1.5 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 px-3.5 py-1.5 rounded-full border border-rose-100 transition-all cursor-pointer"
              >
                ➔ Logout
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => handleNavigate("signup")}
                className="hidden md:flex items-center gap-1.5 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 hover:from-amber-500 hover:to-amber-700 active:scale-95 text-white font-bold text-xs px-5 py-2.5 rounded-full shadow-md shadow-amber-500/25 transition-all cursor-pointer"
              >
                <span>Sign Up</span>
                <span className="text-sm">👤⁺</span>
              </button>
              <button
                onClick={() => handleNavigate("login")}
                className="hidden md:flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-bold text-xs px-4 py-2.5 rounded-full border border-slate-200/60 transition-colors cursor-pointer"
              >
                <span className="text-slate-400">👤</span> Log In
              </button>
            </>
          )}

          <button className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center text-xs transition-all cursor-pointer">
            🔔
          </button>
          <button
            onClick={toggleTheme}
            className="text-slate-400 hover:text-slate-700 text-sm cursor-pointer"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-all duration-300 focus:outline-none cursor-pointer"
            aria-label="Navigation menu"
          >
            {isMobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </nav>

      {isMobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-[60] bg-white/95 backdrop-blur-md"
          onClick={() => setIsMobileMenuOpen(false)}
        >
          <div
            className="fixed top-0 left-0 right-0 bg-white border-b border-slate-100 max-h-[calc(100vh-3.5rem)] overflow-y-auto animate-in slide-in-from-top duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end p-4 pb-0">
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-all duration-300"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex flex-col px-4 pb-4 space-y-1">
              <button
                onClick={() => handleNavigate("home")}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                  currentPage === "home"
                    ? "bg-purple-50 text-purple-700"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <span className="text-xl">🏠</span>
                <span>Home</span>
              </button>

              <button
                onClick={() => handleNavigate("news")}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                  currentPage === "news"
                    ? "bg-purple-50 text-purple-700"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <span className="text-xl">📰</span>
                <span>News</span>
              </button>

              <button
                onClick={() => handleNavigate("subjects")}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                  currentPage === "subjects"
                    ? "bg-purple-50 text-purple-700"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <span className="text-xl">📚</span>
                <span>Subjects</span>
              </button>

              <button
                onClick={() => handleNavigate("courses")}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                  currentPage === "courses"
                    ? "bg-purple-50 text-purple-700"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <span className="text-xl">🎓</span>
                <span>Courses</span>
              </button>

              <button
                onClick={() => handleNavigate("quizzes")}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                  currentPage === "quizzes"
                    ? "bg-purple-50 text-purple-700"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <span className="text-xl">📝</span>
                <span>Quizzes</span>
              </button>

              <button
                onClick={() => handleNavigate("monthly-leaderboard")}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                  currentPage === "monthly-leaderboard"
                    ? "bg-purple-50 text-purple-700"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <span className="text-xl">🏆</span>
                <span>Leaderboard</span>
              </button>

              <button
                onClick={() => handleNavigate("add")}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                  currentPage === "add"
                    ? "bg-purple-50 text-purple-700"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <span className="text-xl">➕</span>
                <span>Add Summary</span>
              </button>

              {user ? (
                <>
                  <div className="h-px bg-slate-100 my-2" />
                  {isAdmin && (
                    <button
                      onClick={() => handleNavigate("admin")}
                      className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                        currentPage === "admin"
                          ? "bg-purple-50 text-purple-700"
                          : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                      }`}
                    >
                      <span className="text-xl">🛡️</span>
                      <span>Admin</span>
                    </button>
                  )}

                  <button
                    onClick={() => handleNavigate("profile")}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                      currentPage === "profile"
                        ? "bg-purple-50 text-purple-700"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                    }`}
                  >
                    <span className="text-xl">👤</span>
                    <span>Profile</span>
                  </button>

                  <button
                    onClick={() => navigate("/mistakes")}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold text-amber-700 hover:text-amber-800 hover:bg-amber-50 transition-all touch-manipulation"
                  >
                    <span className="text-xl">⚠️</span>
                    <span>Mistakes</span>
                    {mistakesCount > 0 && (
                      <span className="ml-auto bg-amber-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                        {mistakesCount}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={handleSignOut}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 transition-all touch-manipulation"
                  >
                    <span className="text-xl">🚪</span>
                    <span>Logout</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="h-px bg-slate-100 my-2" />
                  <button
                    onClick={() => handleNavigate("signup")}
                    className="flex items-center gap-3 px-4 py-4 rounded-lg text-base font-bold bg-amber-400 text-black border border-amber-400 transition-all touch-manipulation"
                  >
                    <span className="text-xl">📝</span>
                    <span>Sign Up</span>
                  </button>

                  <button
                    onClick={() => handleNavigate("login")}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-all touch-manipulation"
                  >
                    <span className="text-xl">🔑</span>
                    <span>Login</span>
                  </button>
                </>
              )}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
});