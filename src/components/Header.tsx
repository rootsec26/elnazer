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
} from "lucide-react";
import React, { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { useNavigate, useLocation } from "react-router-dom";
import { NotificationBell } from "./NotificationBell";

export const Header = React.memo(function Header() {
  const { user, isAdmin, isAdminLoading, adminRole, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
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

  const handleNavigate = (page: string, id?: string) => {
    navigate(id ? `/${page}/${id}` : `/${page}`);
    setIsMobileMenuOpen(false); // Close mobile menu on navigation
  };

  return (
    <header className="bg-[#050505]/80 backdrop-blur-md border-b border-gray-800 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-14 sm:h-16">
          {/* Back Button (shows when not on home page) */}
          {currentPage !== "home" && (
            <button
              onClick={() => navigate(-1)}
              className="mr-2 p-2 rounded-lg text-brand-gray hover:text-white hover:bg-white/10 transition-colors lg:hidden"
              aria-label="Go back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          {/* Logo/Brand */}
          <button
            onClick={() => handleNavigate("home")}
            className="flex items-center text-white hover:text-brand-gold transition-all duration-300 min-w-0 glow-text"
          >
            <img src="/alnazer_logo.png.jpeg" alt="Al-Nazer English Platform" className="w-10 h-10 sm:w-12 sm:h-12 object-contain" />
          </button>

          {/* Navigation Bar */}
          <nav className="flex items-center gap-2 lg:gap-4 flex-shrink-0">
            {/* Desktop Navigation - Hidden on mobile, shown on tablet/desktop */}
            <div className="hidden lg:flex items-center gap-1 xl:gap-2">
              <button
                onClick={() => handleNavigate("home")}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300 ${
                  currentPage === "home"
                    ? "bg-brand-gold/20 text-brand-gold border border-brand-gold/50"
                    : "text-brand-gray hover:text-white hover:bg-white/10"
                }`}
              >
                Home
              </button>

              <button
                onClick={() => handleNavigate("news")}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300 ${
                  currentPage === "news"
                    ? "bg-brand-gold/20 text-brand-gold border border-brand-gold/50"
                    : "text-brand-gray hover:text-white hover:bg-white/10"
                }`}
              >
                News
              </button>

              <button
                onClick={() => handleNavigate("subjects")}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300 ${
                  currentPage === "subjects"
                    ? "bg-brand-gold/20 text-brand-gold border border-brand-gold/50"
                    : "text-brand-gray hover:text-white hover:bg-white/10"
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                Subjects
              </button>

              <button
                onClick={() => handleNavigate("courses")}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300 ${
                  currentPage === "courses"
                    ? "bg-brand-gold/20 text-brand-gold border border-brand-gold/50"
                    : "text-brand-gray hover:text-white hover:bg-white/10"
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                Courses
              </button>

              <button
                onClick={() => handleNavigate("quizzes")}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300 ${
                  currentPage === "quizzes"
                    ? "bg-brand-gold/20 text-brand-gold border border-brand-gold/50"
                    : "text-brand-gray hover:text-white hover:bg-white/10"
                }`}
              >
                <FileText className="w-4 h-4" />
                Quizzes
              </button>

              <button
                onClick={() => handleNavigate("monthly-leaderboard")}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300 ${
                  currentPage === "monthly-leaderboard"
                    ? "bg-brand-gold/20 text-brand-gold border border-brand-gold/50"
                    : "text-brand-gray hover:text-white hover:bg-white/10"
                }`}
              >
                <Trophy className="w-4 h-4" />
                Leaderboard
              </button>

              <button
                onClick={() => handleNavigate("add")}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300 ${
                  currentPage === "add"
                    ? "bg-brand-gold text-black border border-brand-gold"
                    : "text-brand-gray hover:text-white hover:bg-white/10"
                }`}
              >
                <Plus className="w-4 h-4" />
                Add Summary
              </button>

              {user ? (
                <>
                  {isAdminLoading ? (
                    <div className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-brand-gray">
                      <div className="w-4 h-4 border-2 border-brand-gold-bright border-t-transparent rounded-full animate-spin" />
                    </div>
                  ) : (
                    isAdmin && (
                      <button
                        onClick={() => handleNavigate("admin")}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300 ${
                          currentPage === "admin"
                            ? "bg-brand-gold/20 text-brand-gold"
                            : "text-gray-500 dark:text-gray-400 hover:text-white hover:bg-white/10"
                        }`}
                      >
                        <Shield className="w-4 h-4" />
                        Admin
                      </button>
                    )
                  )}
                  <button
                    onClick={() => handleNavigate("profile")}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300 ${
                      currentPage === "profile"
                        ? "bg-brand-gold/20 text-brand-gold border border-brand-gold/50"
                        : "text-brand-gray hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <User className="w-4 h-4" />
                    Profile
                  </button>
                  <button
                    onClick={handleSignOut}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-brand-gray hover:text-red-400 hover:bg-red-500/10 transition-all duration-300"
                  >
                    <LogOut className="w-4 h-4" />
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => handleNavigate("signup")}
                    className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-bold bg-brand-gold text-black hover:bg-brand-gold-bright transition-all duration-300"
                  >
                    Sign Up
                  </button>
                  <button
                    onClick={() => handleNavigate("login")}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-brand-gray hover:text-white hover:bg-white/10 transition-all duration-300"
                  >
                    Login
                  </button>
                </>
              )}
            </div>

            {/* Right side elements - Always visible */}
            <div className="flex items-center gap-2">
              {/* Developer Signature - Desktop only */}
              <span className="hidden md:inline-block font-['Caveat',_cursive] text-lg text-gray-400 tracking-wider -rotate-2 opacity-80 select-none">
                mr.mido
              </span>

              {/* Notifications Bell */}
              <NotificationBell onNavigate={handleNavigate} />

              {/* Theme Toggle Button - Always visible */}
              <button
                onClick={toggleTheme}
                className="p-2 rounded-lg text-brand-gray hover:text-brand-gold hover:bg-white/10 transition-all duration-300"
                aria-label={
                  theme === "dark" ? "Enable light mode" : "Enable dark mode"
                }
              >
                {theme === "dark" ? (
                  <Sun className="w-5 h-5" />
                ) : (
                  <Moon className="w-5 h-5" />
                )}
              </button>

              {/* Mobile Menu Button - Mobile only, hidden on tablet+ */}
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="lg:hidden p-2 rounded-lg text-brand-gray hover:text-white hover:bg-white/10 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-brand-gold/50"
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

          {/* Mobile Menu */}
          {isMobileMenuOpen && (
            <div
              className="lg:hidden fixed inset-0 z-[60] bg-black/90 backdrop-blur-md"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <div
                className="fixed top-14 left-0 right-0 bg-[#050505] border-t border-gray-800 max-h-[calc(100vh-3.5rem)] overflow-y-auto animate-in slide-in-from-top duration-300"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Close Button */}
                <div className="flex justify-end p-4 pb-0">
                  <button
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="p-2 rounded-lg text-brand-gray hover:text-brand-gold hover:bg-white/10 transition-all duration-300"
                    aria-label="Close menu"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <nav className="flex flex-col px-4 pb-4 space-y-2">
                  {/* Mobile Navigation Links */}
                  <button
                    onClick={() => handleNavigate("home")}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                      currentPage === "home"
                        ? "bg-brand-gold/20 text-brand-gold border border-brand-gold/50"
                        : "text-brand-gray hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <span className="text-xl">🏠</span>
                    <span>Home</span>
                  </button>

                  <button
                    onClick={() => handleNavigate("news")}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                      currentPage === "news"
                        ? "bg-brand-gold/20 text-brand-gold border border-brand-gold/50"
                        : "text-brand-gray hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <span className="text-xl">📰</span>
                    <span>News</span>
                  </button>

                  <button
                    onClick={() => handleNavigate("subjects")}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                      currentPage === "subjects"
                        ? "bg-brand-gold/20 text-brand-gold border border-brand-gold/50"
                        : "text-brand-gray hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <span className="text-xl">📚</span>
                    <span>Subjects</span>
                  </button>

                  {isAdmin && adminRole === "doctor" && (
                    <button
                      onClick={() => handleNavigate("courses")}
                      className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                        currentPage === "courses"
                          ? "bg-brand-gold/20 text-brand-gold border border-brand-gold/50"
                          : "text-brand-gray hover:text-white hover:bg-white/10"
                      }`}
                    >
                      <span className="text-xl">🎓</span>
                      <span>Courses</span>
                    </button>
                  )}

                  <button
                    onClick={() => handleNavigate("quizzes")}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                      currentPage === "quizzes"
                        ? "bg-brand-gold/20 text-brand-gold border border-brand-gold/50"
                        : "text-brand-gray hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <span className="text-xl">📝</span>
                    <span>Quizzes</span>
                  </button>

                  <button
                    onClick={() => handleNavigate("monthly-leaderboard")}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                      currentPage === "monthly-leaderboard"
                        ? "bg-brand-gold/20 text-brand-gold border border-brand-gold/50"
                        : "text-brand-gray hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <span className="text-xl">🏆</span>
                    <span>Leaderboard</span>
                  </button>

                  <button
                    onClick={() => handleNavigate("add")}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                      currentPage === "add"
                        ? "bg-brand-gold text-black border border-brand-gold"
                        : "text-brand-gray hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <span className="text-xl">➕</span>
                    <span>Add Summary</span>
                  </button>

                  {/* User Actions */}
                  {user ? (
                    <>
                      <div className="h-px bg-gradient-to-r from-transparent via-brand-gold/30 to-transparent my-2" />
                      {isAdmin && (
                        <button
                          onClick={() => handleNavigate("admin")}
                          className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold transition-all touch-manipulation ${
                            currentPage === "admin"
                              ? "bg-brand-gold text-black border border-brand-gold"
                              : "text-brand-gray hover:text-white hover:bg-white/10"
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
                            ? "bg-brand-gold/20 text-brand-gold border border-brand-gold/50"
                            : "text-brand-gray hover:text-white hover:bg-white/10"
                        }`}
                      >
                        <span className="text-xl">👤</span>
                        <span>Profile</span>
                      </button>

                      <button
                        onClick={handleSignOut}
                        className="flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold text-brand-gray hover:text-red-400 hover:bg-red-500/10 transition-all touch-manipulation"
                      >
                        <span className="text-xl">🚪</span>
                        <span>Logout</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="h-px bg-gradient-to-r from-transparent via-brand-gold/30 to-transparent my-2" />
                      <button
                        onClick={() => handleNavigate("signup")}
                        className="flex items-center gap-3 px-4 py-4 rounded-lg text-base font-bold bg-brand-gold text-black border border-brand-gold transition-all touch-manipulation"
                      >
                        <span className="text-xl">📝</span>
                        <span>Sign Up</span>
                      </button>

                      <button
                        onClick={() => handleNavigate("login")}
                        className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-semibold text-brand-gray hover:text-white hover:bg-white/10 transition-all touch-manipulation`}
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
        </div>
      </div>
    </header>
  );
});
