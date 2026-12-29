import { useEffect, useState } from "react";
import { User, Mail, Edit3, Save, X, RefreshCw, Calendar, Clock, Award, Settings, Bell, ArrowLeft, Crown, Star, Zap, AtSign, KeyRound, Copy, Check, GraduationCap, Lock, ShieldCheck, Smartphone, UserRound } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { getDateLocale } from "../lib/formatDate";
import { NotificationSettings } from "../components/NotificationManager";
import { AdminProfileImage } from "../components/AdminProfileImage";
import { checkUsernameAvailability } from "../lib/usernameApi";
import { getMyDmCode } from "../lib/dmApi";
import { supabase } from "../lib/supabase";
import { useAccountActivation } from "../hooks/useAccountActivation";
import { formatEgyptianPhoneForDisplay } from "../lib/egyptianPhone";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import { AmbitionBanner } from "../components/AmbitionBanner";
import { getContentLevelDisplay } from "../constants/systems";
import {
  isUsernameInputValid,
  isValidUsernameFormat,
  isReservedUsername,
  normalizeUsername,
  sanitizeUsernameInput,
} from "../lib/username";

interface ProfilePageProps {
  onNavigate: (page: string) => void;
}

function LockedPhoneField({
  icon: Icon,
  label,
  phone,
  verified,
  ar,
}: {
  icon: typeof Smartphone;
  label: string;
  phone: string | null;
  verified: boolean;
  ar: boolean;
}) {
  const display = phone ? formatEgyptianPhoneForDisplay(phone) : ar ? "غير مسجل" : "Not provided";
  return (
    <div className="rounded-2xl border border-slate-100 dark:border-border bg-slate-50/60 dark:bg-white/[0.03] p-4">
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400">
          <Icon className="h-4 w-4" />
        </span>
        <span className="text-xs font-semibold text-slate-400 dark:text-muted-foreground tracking-wider">{label}</span>
      </div>
      <div className="relative">
        <input
          type="tel"
          readOnly
          disabled
          dir="ltr"
          value={display}
          className="w-full cursor-not-allowed rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] py-2.5 ps-4 pe-10 font-mono text-sm font-bold text-slate-700 dark:text-slate-200"
        />
        <Lock className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      </div>
      <div className="mt-2 flex justify-end">
        {phone ? (
          verified ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-300">
              <Check className="h-3.5 w-3.5" />
              {ar ? "تم التأكيد" : "Verified"}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-bold text-amber-600 dark:text-amber-300">
              <Clock className="h-3.5 w-3.5" />
              {ar ? "قيد الانتظار" : "Pending"}
            </span>
          )
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/[0.05] px-3 py-1 text-xs font-bold text-slate-500">
            {ar ? "غير مسجل" : "Not provided"}
          </span>
        )}
      </div>
    </div>
  );
}

function ProfilePage({ onNavigate }: ProfilePageProps) {
  const { user, displayName, isAdmin, isAdminLoading, adminRole, username, academicLevelVerified, updateDisplayName, updateUsername, refreshAdminStatus } = useAuth();
  const { language, t } = useLanguage();
  const { levelOptions } = useAcademicSystems();
  const [gradeModalOpen, setGradeModalOpen] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState("");
  const [gradeSaving, setGradeSaving] = useState(false);
  const [gradeFeedback, setGradeFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [newDisplayName, setNewDisplayName] = useState(displayName || "");
  const [isSaving, setIsSaving] = useState(false);
  const [isEditingUsername, setIsEditingUsername] = useState(false);
  const [newUsername, setNewUsername] = useState(username || "");
  const [usernameStatus, setUsernameStatus] = useState<
    "idle" | "checking" | "available" | "taken" | "invalid" | "error"
  >("idle");
  const [usernameSaving, setUsernameSaving] = useState(false);
  const [usernameFeedback, setUsernameFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [dmCode, setDmCode] = useState<string | null>(null);
  const [dmCodeCopied, setDmCodeCopied] = useState(false);
  const { status: activationStatus, loading: activationLoading } = useAccountActivation();

  useEffect(() => {
    let cancelled = false;
    getMyDmCode()
      .then((code) => {
        if (!cancelled) setDmCode(code);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isEditingUsername) return;
    const normalized = normalizeUsername(newUsername);
    const current = normalizeUsername(username || "");
    if (!normalized || normalized === current) {
      setUsernameStatus("idle");
      return;
    }
    if (!isValidUsernameFormat(normalized) || isReservedUsername(normalized)) {
      setUsernameStatus("invalid");
      return;
    }

    let cancelled = false;
    setUsernameStatus("checking");
    const timer = window.setTimeout(async () => {
      try {
        const available = await checkUsernameAvailability(normalized);
        if (!cancelled) setUsernameStatus(available ? "available" : "taken");
      } catch {
        if (!cancelled) setUsernameStatus("error");
      }
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isEditingUsername, newUsername, username]);

  const handleStartUsernameEdit = () => {
    setNewUsername(username || "");
    setUsernameStatus("idle");
    setUsernameFeedback(null);
    setIsEditingUsername(true);
  };

  const handleSaveUsername = async () => {
    const normalized = sanitizeUsernameInput(newUsername);
    setNewUsername(normalized);
    setUsernameFeedback(null);

    if (normalized === normalizeUsername(username || "")) {
      setIsEditingUsername(false);
      return;
    }

    if (!isUsernameInputValid(normalized)) {
      setUsernameStatus("invalid");
      setUsernameFeedback({ type: "error", message: t("username.invalid") });
      return;
    }

    setUsernameSaving(true);
    try {
      await updateUsername(normalized);
      setUsernameFeedback({ type: "success", message: t("username.saved") });
      setIsEditingUsername(false);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      const days = (err as { daysRemaining?: number })?.daysRemaining;
      if (code === "username_taken") {
        setUsernameStatus("taken");
        setUsernameFeedback({ type: "error", message: t("username.taken") });
      } else if (code === "username_cooldown") {
        setUsernameStatus("error");
        setUsernameFeedback({
          type: "error",
          message: t("username.cooldown").replace("{days}", String(days ?? "")),
        });
      } else if (code === "username_too_different") {
        setUsernameStatus("error");
        setUsernameFeedback({ type: "error", message: t("username.tooDifferent") });
      } else if (code === "reserved_username") {
        setUsernameStatus("error");
        setUsernameFeedback({ type: "error", message: t("username.reserved") });
      } else {
        setUsernameFeedback({ type: "error", message: t("username.updateError") });
      }
    } finally {
      setUsernameSaving(false);
    }
  };

  const handleSaveGrade = async () => {
    if (!selectedLevel || gradeSaving) return;
    setGradeSaving(true);
    setGradeFeedback(null);
    try {
      const { data, error } = await supabase.rpc("change_my_academic_level", {
        p_level: selectedLevel,
      });
      if (error) throw error;
      const obj = data as { success?: boolean; error?: string; days_remaining?: number } | null;
      if (obj && obj.success === false) {
        if (obj.error === "grade_cooldown") {
          const days = obj.days_remaining ?? 30;
          setGradeFeedback({
            type: "error",
            message: language === "ar"
              ? `تقدر تغيّر الصف الدراسي مرة أخرى بعد ${days} يوم`
              : `You can change your grade again in ${days} day(s)`,
          });
        } else {
          setGradeFeedback({ type: "error", message: language === "ar" ? "تعذر تغيير الصف" : "Failed to change grade" });
        }
        return;
      }
      setGradeModalOpen(false);
      setGradeFeedback({
        type: "success",
        message: language === "ar" ? "تم تغيير الصف الدراسي بنجاح" : "Grade updated successfully",
      });
    } catch {
      setGradeFeedback({ type: "error", message: language === "ar" ? "حصل خطأ — حاول مرة أخرى" : "Something went wrong — try again" });
    } finally {
      setGradeSaving(false);
    }
  };

  const handleCancelUsernameEdit = () => {
    setNewUsername(username || "");
    setUsernameStatus("idle");
    setUsernameFeedback(null);
    setIsEditingUsername(false);
  };

  // Note: Admin status is now cached and doesn't need refresh on every visit

  const handleSaveDisplayName = async () => {
    if (!newDisplayName.trim() || newDisplayName.trim() === displayName) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      await updateDisplayName(newDisplayName.trim());
      setIsEditing(false);
    } catch (error) {
      console.error("Error updating display name:", error);
      alert(t("profile.nameError"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setNewDisplayName(displayName || "");
    setIsEditing(false);
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-muted flex items-center justify-center px-4">
        <div className="text-center bg-card rounded-2xl border border-slate-100 dark:border-border shadow-sm dark:shadow-none p-8 max-w-sm w-full">
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
            <User className="w-8 h-8 text-slate-400 dark:text-muted-foreground" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-foreground mb-4">
            {t("profile.pleaseSignIn")}
          </h1>
          <p className="text-muted-foreground mb-6">
            {t("profile.signInDesc")}
          </p>
          <button
            onClick={() => onNavigate("login")}
            className="px-6 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-medium"
          >
            {t("profile.signIn")}
          </button>
        </div>
      </div>
    );
  }

  const getRoleIcon = () => {
    if (!isAdmin) return <User className="w-4 h-4" />;
    if (adminRole === "super_admin") return <Crown className="w-4 h-4" />;
    if (adminRole === "doctor") return <Award className="w-4 h-4" />;
    return <Star className="w-4 h-4" />;
  };

  const getRoleBadge = () => {
    if (!isAdmin) return null;
    const badges = {
      super_admin: { bg: "bg-blue-500", border: "border-blue-400", text: t("profile.superAdmin"), icon: Crown },
      doctor: { bg: "bg-brand-gold", border: "border-yellow-400", text: t("profile.doctorAdmin"), icon: Award },
      admin: { bg: "bg-brand-blue", border: "border-blue-400", text: t("profile.assistantAdmin"), icon: Star }
    };
    const badge = badges[adminRole as keyof typeof badges] || badges.admin;
    const Icon = badge.icon;
    
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-600 rounded-full">
        <Icon className="w-3.5 h-3.5 text-white" />
        <span className="text-white text-xs font-semibold tracking-wider">{badge.text}</span>
      </div>
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 bg-slate-50 dark:bg-muted min-h-screen">
      {/* Page Title */}
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-500 flex items-center justify-center shadow-lg dark:shadow-none shadow-indigo-200">
          <User className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-foreground">{t("profile.myProfile")}</h1>
          <p className="text-muted-foreground text-sm">{t("profile.manageAccount")}</p>
        </div>
      </div>

      {/* Dream banner — only renders when the student wrote their ambition */}
      <AmbitionBanner />

      {/* Main Profile Card */}
      <div className="relative rounded-2xl overflow-hidden bg-card border border-slate-100 dark:border-border shadow-sm dark:shadow-none">
        {/* Background Effects */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-50/50 dark:bg-indigo-500/50 rounded-full -mr-48 -mt-48 blur-3xl" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-50/50 dark:bg-blue-500/50 rounded-full -ml-32 -mb-32 blur-3xl" />
        
        <div className="relative z-10 p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
            {/* Profile Image */}
            <div className="relative">
              <div className="absolute -inset-1 bg-gradient-to-br from-indigo-500 to-blue-500 rounded-full blur opacity-20 animate-pulse" />
              <AdminProfileImage
                size="2xl"
                className="relative w-24 h-24 bg-gradient-to-tr from-indigo-500 to-blue-500 border-2 border-white shadow-md dark:shadow-none shadow-indigo-100"
                editable={false}
              />
            </div>
            
            {/* User Info */}
            <div className="flex-1 text-center sm:text-left">
              <div className="flex flex-col sm:flex-row items-center gap-3 mb-2">
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-800 dark:text-foreground">{displayName}</h2>
                {getRoleBadge()}
              </div>
              
              <div className="flex items-center justify-center sm:justify-start gap-4 text-sm">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  {getRoleIcon()}
                  {isAdmin
                    ? adminRole === "super_admin"
                      ? t("profile.superAdmin")
                      : adminRole === "doctor"
                        ? t("profile.doctorAdmin")
                        : adminRole === "admin"
                          ? t("profile.assistantAdmin")
                          : t("profile.student")
                    : t("profile.student")}
                </span>
                <span className="text-slate-300 dark:text-slate-200">|</span>
                <button 
                  onClick={() => refreshAdminStatus()}
                  disabled={isAdminLoading}
                  className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-400 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isAdminLoading ? "animate-spin" : ""}`} />
                  <span>{t("profile.refreshStatus")}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Info Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Display Name Card */}
        <div className="group p-5 rounded-2xl bg-card border border-slate-100 dark:border-border shadow-sm dark:shadow-none hover:shadow-md dark:hover:shadow-none transition-all duration-300">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <User className="w-5 h-5" />
              </div>
              <span className="text-xs font-semibold text-slate-400 dark:text-muted-foreground tracking-wider">{t("profile.displayName")}</span>
            </div>
            {!isEditing && (
              <button
                onClick={() => setIsEditing(true)}
                className="p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg transition-all opacity-0 group-hover:opacity-100"
              >
                <Edit3 className="w-4 h-4" />
              </button>
            )}
          </div>
          
          {isEditing ? (
            <div className="space-y-3">
              <input
                type="text"
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-muted border border-border rounded-xl text-slate-800 dark:text-foreground focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                placeholder={t("profile.displayNamePlaceholder")}
                maxLength={50}
              />
              <div className="flex gap-2">
                <button
                  onClick={handleSaveDisplayName}
                  disabled={isSaving}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-all disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {t("profile.save")}
                </button>
                <button
                  onClick={handleCancelEdit}
                  className="px-4 py-2 bg-muted text-slate-600 dark:text-muted-foreground rounded-xl hover:bg-slate-200 dark:hover:bg-white/10 transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <p className="text-base font-bold text-slate-800 dark:text-foreground">{displayName || t("profile.notSet")}</p>
          )}
        </div>

        {/* Username Card */}
        <div className="group p-5 rounded-2xl bg-card border border-slate-100 dark:border-border shadow-sm dark:shadow-none hover:shadow-md dark:hover:shadow-none transition-all duration-300">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-500/10 text-violet-600 dark:text-violet-300 flex items-center justify-center">
                <AtSign className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-400 dark:text-muted-foreground tracking-wider">{t("username.profileTitle")}</span>
                <p className="text-[11px] text-muted-foreground">{t("username.profileDesc")}</p>
              </div>
            </div>
            {!isEditingUsername && (
              <button
                onClick={handleStartUsernameEdit}
                className="p-2 text-violet-600 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-500/10 rounded-lg transition-all opacity-0 group-hover:opacity-100"
              >
                <Edit3 className="w-4 h-4" />
              </button>
            )}
          </div>

          {usernameFeedback && (
            <div
              className={`mb-3 rounded-xl border p-2.5 text-xs font-medium ${
                usernameFeedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                  : "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
              }`}
            >
              {usernameFeedback.message}
            </div>
          )}

          {isEditingUsername ? (
            <div className="space-y-3">
              <div className="relative">
                <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  dir="ltr"
                  value={newUsername}
                  onChange={(e) => setNewUsername(sanitizeUsernameInput(e.target.value))}
                  className="w-full rounded-xl border border-border bg-slate-50 py-2.5 pl-9 pr-4 font-mono text-sm font-bold text-slate-800 outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10 dark:bg-muted dark:text-foreground"
                  placeholder={t("username.placeholder")}
                  maxLength={30}
                />
              </div>
              <div className="flex min-h-4 items-center justify-between gap-3 text-xs">
                <span
                  className={
                    usernameStatus === "available"
                      ? "text-emerald-600 dark:text-emerald-300"
                      : usernameStatus === "taken" || usernameStatus === "invalid" || usernameStatus === "error"
                        ? "text-red-600 dark:text-red-300"
                        : "text-muted-foreground"
                  }
                >
                  {usernameStatus === "checking"
                    ? t("username.checking")
                    : usernameStatus === "available"
                      ? t("username.available")
                      : usernameStatus === "taken"
                        ? t("username.taken")
                        : usernameStatus === "invalid"
                          ? t("username.invalid")
                          : usernameStatus === "error"
                            ? t("username.checkUnavailable")
                            : t("username.hint")}
                </span>
                <span className="text-muted-foreground" dir="ltr">{newUsername.length}/30</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleSaveUsername}
                  disabled={usernameSaving || usernameStatus === "checking" || usernameStatus === "taken" || usernameStatus === "invalid" || usernameStatus === "error"}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-violet-600 text-white font-semibold rounded-xl hover:bg-violet-700 transition-all disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {usernameSaving ? t("common.loading") : t("profile.save")}
                </button>
                <button
                  onClick={handleCancelUsernameEdit}
                  className="px-4 py-2 bg-muted text-slate-600 dark:text-muted-foreground rounded-xl hover:bg-slate-200 dark:hover:bg-white/10 transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <p className="text-base font-bold text-slate-800 dark:text-foreground" dir="ltr">
              {username ? `@${username}` : t("profile.notSet")}
            </p>
          )}
        </div>

        {/* Academic Grade Card — current level + rate-limited change */}
        <div className="p-5 rounded-2xl bg-card border border-slate-100 dark:border-border shadow-sm dark:shadow-none hover:shadow-md dark:hover:shadow-none transition-all duration-300">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <span className="text-xs font-semibold text-slate-400 dark:text-muted-foreground tracking-wider">
                {language === "ar" ? "الصف الدراسي" : "Academic Grade"}
              </span>
              <p className="text-base font-bold text-slate-800 dark:text-foreground">
                {academicLevelVerified
                  ? getContentLevelDisplay(academicLevelVerified, language)
                  : t("profile.notSet")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedLevel(academicLevelVerified ?? "");
                setGradeFeedback(null);
                setGradeModalOpen(true);
              }}
              className="px-4 py-2 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-semibold rounded-xl hover:bg-indigo-100 dark:hover:bg-indigo-500/20 transition-all text-sm"
            >
              {language === "ar" ? "تغيير الصف الدراسي" : "Change grade"}
            </button>
          </div>
          {gradeFeedback && (
            <p className={`text-xs font-semibold ${gradeFeedback.type === "success" ? "text-emerald-600" : "text-red-500"}`}>
              {gradeFeedback.message}
            </p>
          )}
        </div>

        {/* Private Chat Code Card — secret DM verification code (own only) */}
        {dmCode && (
          <div className="p-5 rounded-2xl bg-card border border-sky-100 dark:border-sky-500/20 shadow-sm dark:shadow-none">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-400 dark:text-muted-foreground tracking-wider">
                  {language === "ar" ? "كود المحادثة الخاصة" : "Private Chat Code"}
                </span>
                <p className="text-[11px] text-slate-400 dark:text-muted-foreground">
                  {language === "ar"
                    ? "شاركه مع زميلك عشان يفعّل المحادثة الخاصة معاك — متشاروش مع حد تاني"
                    : "Share it with a classmate to activate your private chat — keep it private"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(dmCode);
                  setDmCodeCopied(true);
                  window.setTimeout(() => setDmCodeCopied(false), 1500);
                } catch {
                  // ignore
                }
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-sky-200 bg-sky-50/60 px-4 py-3 font-mono text-lg font-black tracking-[0.2em] text-sky-700 transition hover:bg-sky-50 dark:border-sky-400/30 dark:bg-sky-500/[0.07] dark:text-sky-300"
              dir="ltr"
            >
              {dmCode}
              {dmCodeCopied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        )}

        {/* Email Card */}
        <div className="p-5 rounded-2xl bg-card border border-slate-100 dark:border-border shadow-sm dark:shadow-none hover:shadow-md dark:hover:shadow-none transition-all duration-300">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>
            <span className="text-xs font-semibold text-slate-400 dark:text-muted-foreground tracking-wider">{t("profile.emailAddress")}</span>
          </div>
          <p className="text-base font-bold text-slate-800 dark:text-foreground truncate">{user.email}</p>
        </div>

        {/* Registration Date Card */}
        <div className="p-5 rounded-2xl bg-card border border-slate-100 dark:border-border shadow-sm dark:shadow-none hover:shadow-md dark:hover:shadow-none transition-all duration-300">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <span className="text-xs font-semibold text-slate-400 dark:text-muted-foreground tracking-wider">{t("profile.memberSince")}</span>
          </div>
          <p className="text-base font-bold text-slate-800 dark:text-foreground">
            {user.created_at
              ? new Date(user.created_at).toLocaleDateString(getDateLocale(language), {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })
              : t("profile.notAvailable")}
          </p>
        </div>

        {/* Last Sign In Card */}
        <div className="p-5 rounded-2xl bg-card border border-slate-100 dark:border-border shadow-sm dark:shadow-none hover:shadow-md dark:hover:shadow-none transition-all duration-300">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <span className="text-xs font-semibold text-slate-400 dark:text-muted-foreground tracking-wider">{t("profile.lastSignIn")}</span>
          </div>
          <p className="text-base font-bold text-slate-800 dark:text-foreground">
            {user.last_sign_in_at
              ? new Date(user.last_sign_in_at).toLocaleDateString(getDateLocale(language), {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : t("profile.notAvailable")}
          </p>
        </div>
      </div>

      {/* Verification Phones — read-only, locked for security (students with an activation profile only) */}
      {!isAdmin && activationStatus?.has_activation_row && (
        <div className="rounded-2xl bg-card border border-slate-100 dark:border-border shadow-sm dark:shadow-none p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-foreground">
                {language === "ar" ? "أرقام التفعيل" : "Verification Numbers"}
              </h3>
              <p className="text-muted-foreground text-sm">
                {language === "ar"
                  ? "أرقام الطالب وولي الأمر المستخدمة في التحقق — للقراءة فقط"
                  : "Student & parent numbers used for verification — read only"}
              </p>
            </div>
          </div>

          {activationLoading && !activationStatus ? (
            <div className="flex justify-center py-4">
              <RefreshCw className="h-5 w-5 animate-spin text-slate-400" />
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <LockedPhoneField
                icon={Smartphone}
                label={language === "ar" ? "رقم الطالب" : "Student phone"}
                phone={activationStatus?.student_phone ?? null}
                verified={activationStatus?.student_phone_verified ?? false}
                ar={language === "ar"}
              />
              <LockedPhoneField
                icon={UserRound}
                label={language === "ar" ? "رقم ولي الأمر" : "Parent phone"}
                phone={activationStatus?.parent_phone ?? null}
                verified={activationStatus?.parent_phone_verified ?? false}
                ar={language === "ar"}
              />
            </div>
          )}

          <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-slate-400 dark:text-muted-foreground">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {language === "ar"
              ? "الأرقام محفوظة ومقفلة لأسباب الأمان — لتغييرها تواصل مع إدارة المنصة"
              : "Numbers are saved and locked for security — contact the platform admin to change them"}
          </p>
        </div>
      )}

      {/* Notification Settings Card */}
      <div className="rounded-2xl bg-card border border-slate-100 dark:border-border shadow-sm dark:shadow-none p-6 mb-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-500 dark:text-blue-300 flex items-center justify-center p-2.5">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-800 dark:text-foreground">{t("profile.notificationSettings")}</h3>
            <p className="text-muted-foreground text-sm">{t("profile.manageNotifications")}</p>
          </div>
        </div>
        <div>
          <NotificationSettings />
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => onNavigate("home")}
          className="flex items-center gap-2 px-5 py-2.5 bg-blue-50 dark:bg-blue-500/10 hover:bg-blue-100 dark:hover:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-semibold rounded-xl transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          {t("profile.backToHome")}
        </button>
        
        {isAdmin && (
          <button
            onClick={() => onNavigate("admin")}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-100/70 dark:bg-blue-500/70 hover:bg-blue-100 dark:hover:bg-blue-500/15 text-blue-700 dark:text-blue-400 font-semibold rounded-xl transition-all"
          >
            <Zap className="w-4 h-4" />
            {t("profile.adminPanel")}
          </button>
        )}
        
        <button
          onClick={() => setIsEditing(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-muted hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-muted-foreground font-semibold rounded-xl transition-all"
        >
          <Settings className="w-4 h-4" />
          {t("profile.editProfile")}
        </button>
      </div>

      {/* Grade change modal */}
      {gradeModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm" onClick={() => !gradeSaving && setGradeModalOpen(false)}>
          <div className="w-full max-w-sm rounded-3xl bg-card border border-slate-100 dark:border-border p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-slate-800 dark:text-foreground mb-1">
              {language === "ar" ? "تغيير الصف الدراسي" : "Change academic grade"}
            </h3>
            <p className="text-xs text-muted-foreground mb-4">
              {language === "ar"
                ? "هل أنت متأكد من تغيير صفك؟ لن تتمكن من تغييره مرة أخرى إلا بعد 30 يوماً."
                : "Are you sure? You won't be able to change it again for 30 days."}
            </p>
            <select
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 mb-4"
            >
              <option value="">{language === "ar" ? "— اختار الصف —" : "— Select grade —"}</option>
              {levelOptions.map((o) => (
                <option key={o.value} value={o.value}>{language === "ar" ? o.ar : o.en}</option>
              ))}
            </select>
            {gradeFeedback?.type === "error" && (
              <p className="text-xs font-semibold text-red-500 mb-3">{gradeFeedback.message}</p>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setGradeModalOpen(false)}
                disabled={gradeSaving}
                className="flex-1 rounded-xl border border-slate-200 dark:border-white/10 py-2.5 text-sm font-bold text-slate-600 dark:text-slate-300"
              >
                {language === "ar" ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={handleSaveGrade}
                disabled={gradeSaving || !selectedLevel || selectedLevel === academicLevelVerified}
                className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {gradeSaving ? t("common.loading") : (language === "ar" ? "تأكيد" : "Confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ProfilePage;
