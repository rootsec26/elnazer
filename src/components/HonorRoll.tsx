import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "../lib/supabase";
import {
  Trophy,
  Medal,
  Award,
  Download,
  ScrollText,
  Users,
  Clock,
  CheckCircle,
  RefreshCw,
  Search,
  ImageDown,
  FileCheck,
  Star,
} from "lucide-react";
import { isDeveloperEmail } from "../constants/developer";
import { useLanguage } from "../contexts/LanguageContext";
import type { Language } from "../contexts/LanguageContext";
import { formatDate } from "../lib/formatDate";

interface Quiz {
  id: string;
  title: string;
  subject: string;
  year: string;
}

interface StudentEntry {
  user_id: string;
  score: number;
  total_questions: number;
  percentage: number;
  time_taken_seconds: number | null;
  name: string;
  email: string;
  avatar_url: string | null;
  academic_level: string | null;
  rank: number;
}

const TOP_OPTIONS = [3, 5, 10];

function formatTime(seconds: number | null): string {
  if (seconds == null) return "—";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function renderBannerToCanvas(quizTitle: string, students: StudentEntry[], topN: number, language: Language): Promise<Blob> {
  const padding = 40;
  const rowH = 72;
  const headerH = 180;
  const footerH = 56;
  const w = 900;
  const h = headerH + students.length * rowH + footerH + padding * 2;

  return new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, "#0f0a1a");
    bgGrad.addColorStop(0.5, "#1a0f2e");
    bgGrad.addColorStop(1, "#0f0a1a");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Gold border
    ctx.strokeStyle = "#d4a847";
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    // Inner glow border
    ctx.strokeStyle = "rgba(212,168,71,0.15)";
    ctx.lineWidth = 1;
    ctx.strokeRect(16, 16, w - 32, h - 32);

    // ===== HEADER =====
    const y0 = padding;

    // Platform branding
    ctx.fillStyle = "#d4a847";
    ctx.font = "bold 14px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✦  Al-Nazir Platform  ✦", w / 2, y0 + 24);

    // Title
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(`Honor Roll Leaderboard`, w / 2, y0 + 68);

    ctx.fillStyle = "#d4a847";
    ctx.font = "bold 22px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(quizTitle.length > 40 ? quizTitle.slice(0, 37) + "..." : quizTitle, w / 2, y0 + 100);

    // Subtitle / top N label
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.font = "13px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(`Top ${topN} Students`, w / 2, y0 + 128);

    // Divider line
    ctx.strokeStyle = "rgba(212,168,71,0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(60, y0 + 145);
    ctx.lineTo(w - 60, y0 + 145);
    ctx.stroke();

    // ===== TABLE HEADER =====
    const tHeadY = y0 + headerH - 36;
    ctx.fillStyle = "rgba(212,168,71,0.6)";
    ctx.font = "bold 11px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "left";

    const colX = [padding + 20, padding + 70, padding + 390, padding + 590, padding + 720];
    const colLabels = ["#", "Student", "Score", "Grade", "Time"];
    colLabels.forEach((label, i) => {
      ctx.fillText(label, colX[i], tHeadY);
    });

    // ===== ROWS =====
    const rankColors = ["#d4a847", "#b0b0b0", "#cd7f32"];
    const rankIcons = ["🥇", "🥈", "🥉"];

    students.forEach((s, i) => {
      const y = tHeadY + 16 + (i + 1) * rowH;
      const isEven = i % 2 === 0;

      // Row background
      ctx.fillStyle = isEven ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.06)";
      ctx.beginPath();
      ctx.roundRect(padding + 12, y - rowH + 8, w - padding * 2 - 24, rowH - 8, 6);
      ctx.fill();

      // Rank badge
      const rankColor = i < 3 ? rankColors[i] : "rgba(255,255,255,0.3)";
      ctx.fillStyle = rankColor;
      ctx.font = "bold 16px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(i < 3 ? rankIcons[i] : `#${s.rank}`, colX[0], y - 16);

      // Student name
      ctx.fillStyle = "#ffffff";
      ctx.font = "14px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "left";
      const displayName = s.name || s.email?.split("@")[0] || "Student";
      ctx.fillText(displayName.length > 22 ? displayName.slice(0, 20) + ".." : displayName, colX[1], y - 16);

      // Level badge
      if (s.academic_level) {
        ctx.fillStyle = "rgba(212,168,71,0.4)";
        ctx.font = "11px 'Segoe UI', Arial, sans-serif";
        ctx.fillText(s.academic_level, colX[1], y + 6);
      }

      // Percentage with color coding
      const pctColor = s.percentage >= 90 ? "#22c55e" : s.percentage >= 75 ? "#eab308" : "#ef4444";
      ctx.fillStyle = pctColor;
      ctx.font = "bold 18px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${s.percentage}%`, colX[2], y - 12);

      // Score fraction below percentage
      ctx.fillStyle = "rgba(255,255,255,0.4)";
      ctx.font = "11px 'Segoe UI', Arial, sans-serif";
      ctx.fillText(`${s.score}/${s.total_questions}`, colX[2], y + 10);

      // Score bar
      const barX = colX[2] - 50;
      const barW = 100;
      const barY = y + 18;
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, 4, 2);
      ctx.fill();
      ctx.fillStyle = pctColor;
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW * (s.percentage / 100), 4, 2);
      ctx.fill();

      // Time
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.font = "13px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(formatTime(s.time_taken_seconds), colX[4], y - 12);
    });

    // ===== FOOTER =====
    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.font = "11px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`Generated by Al-Nazir Platform — ${formatDate(new Date(), language)}`, w / 2, h - padding - 12);

    canvas.toBlob((blob) => resolve(blob!), "image/png");
  });
}

function renderCertificateToCanvas(student: StudentEntry, quizTitle: string, language: Language): Promise<Blob> {
  const w = 800;
  const h = 600;

  return new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;

    // Background
    const bg = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, 400);
    bg.addColorStop(0, "#1a0f2e");
    bg.addColorStop(1, "#0a0612");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Outer decorative border
    ctx.strokeStyle = "rgba(212,168,71,0.4)";
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, w - 40, h - 40);

    // Inner border
    ctx.strokeStyle = "rgba(212,168,71,0.15)";
    ctx.lineWidth = 1;
    ctx.strokeRect(30, 30, w - 60, h - 60);

    // Top gold accent
    ctx.fillStyle = "#d4a847";
    ctx.fillRect(40, 40, w - 80, 3);

    // Bottom gold accent
    ctx.fillRect(40, h - 43, w - 80, 3);

    // Decorative corner diamonds
    const diamonds = [
      [40, 40], [w - 40, 40], [40, h - 40], [w - 40, h - 40]
    ];
    diamonds.forEach(([dx, dy]) => {
      ctx.fillStyle = "#d4a847";
      ctx.beginPath();
      ctx.moveTo(dx, dy - 8);
      ctx.lineTo(dx + 8, dy);
      ctx.lineTo(dx, dy + 8);
      ctx.lineTo(dx - 8, dy);
      ctx.closePath();
      ctx.fill();
    });

    // Seal icon (circle with star)
    ctx.fillStyle = "rgba(212,168,71,0.1)";
    ctx.beginPath();
    ctx.arc(w / 2, 120, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d4a847";
    ctx.font = "28px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("★", w / 2, 134);

    // Title
    ctx.fillStyle = "#d4a847";
    ctx.font = "bold 14px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Al-Nazir Platform", w / 2, 180);

    // Certificate title
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 26px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Certificate of Excellence", w / 2, 228);

    // Body text
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.font = "16px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("This is proudly presented to", w / 2, 280);

    // Student name
    ctx.fillStyle = "#d4a847";
    ctx.font = "bold 30px 'Segoe UI', Arial, sans-serif";
    const studentName = student.name || student.email?.split("@")[0] || "Student";
    ctx.fillText(studentName, w / 2, 335);

    // Achievement text
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = "15px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(`for outstanding performance in`, w / 2, 385);
    ctx.fillStyle = "#d4a847";
    ctx.font = "bold 16px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(quizTitle.length > 50 ? quizTitle.slice(0, 47) + "..." : quizTitle, w / 2, 415);

    // Score display
    ctx.fillStyle = "#22c55e";
    ctx.font = "bold 22px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(`Score: ${student.percentage}%`, w / 2, 465);

    // Date
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    ctx.font = "12px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(`Issued on: ${formatDate(new Date(), language)}`, w / 2, 520);

    // Verification hash
    const hash = [...Array(16)].map(() => Math.random().toString(36)[2]).join("").toUpperCase();
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.font = "9px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(`Verification Hash: ${hash}`, w / 2, 550);

    canvas.toBlob((blob) => resolve(blob!), "image/png");
  });
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function HonorRoll() {
  const { language } = useLanguage();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [selectedQuizId, setSelectedQuizId] = useState("");
  const [topN, setTopN] = useState(5);
  const [students, setStudents] = useState<StudentEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [generatingPng, setGeneratingPng] = useState(false);
  const [issuedIds, setIssuedIds] = useState<Set<string>>(new Set());
  const [selectedStudent, setSelectedStudent] = useState<StudentEntry | null>(null);
  const [showCertModal, setShowCertModal] = useState(false);
  const bannerRef = useRef<HTMLDivElement>(null);

  // Load quizzes
  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase
          .from("quizzes")
          .select("id, title, subject, year")
          .order("created_at", { ascending: false });
        setQuizzes(data || []);
      } catch {
        // ignore
      }
    })();
  }, []);

  const selectedQuiz = quizzes.find((q) => q.id === selectedQuizId);

  const loadLeaderboard = useCallback(async () => {
    if (!selectedQuizId) return;
    setLoading(true);
    setStudents([]);
    try {
      const { data: attempts } = await supabase
        .from("quiz_attempts")
        .select("id, user_id, score, total_questions, time_taken_seconds")
        .eq("quiz_id", selectedQuizId)
        .order("score", { ascending: false })
        .order("time_taken_seconds", { ascending: true })
        .limit(topN);

      if (!attempts || attempts.length === 0) {
        setStudents([]);
        return;
      }

      // One row per student — retakes keep only their best attempt.
      const bestByUser = new Map<string, any>();
      for (const a of attempts as any[]) {
        const prev = bestByUser.get(a.user_id);
        const pctOf = (r: any) => (r.total_questions > 0 ? r.score / r.total_questions : 0);
        const prevPct = prev ? pctOf(prev) : -1;
        if (!prev || pctOf(a) > prevPct ||
            (pctOf(a) === prevPct && (a.time_taken_seconds ?? Infinity) < (prev.time_taken_seconds ?? Infinity))) {
          bestByUser.set(a.user_id, a);
        }
      }
      const deduped = [...bestByUser.values()]
        .sort((a, b) =>
          (b.total_questions > 0 ? b.score / b.total_questions : 0) - (a.total_questions > 0 ? a.score / a.total_questions : 0) ||
          (a.time_taken_seconds ?? Infinity) - (b.time_taken_seconds ?? Infinity)
        )
        .slice(0, topN);

      const userIds = [...new Set(deduped.map((a: any) => a.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, display_name, email, avatar_url, academic_level")
        .in("id", userIds);

      const profileMap = new Map((profiles || []).map((p: any) => [p.id, p]));

      const entries: StudentEntry[] = (deduped as any[]).map((a, i) => {
        const profile = profileMap.get(a.user_id);
        const pct = a.total_questions > 0 ? Math.round((a.score / a.total_questions) * 100) : 0;
        return {
          user_id: a.user_id,
          score: a.score,
          total_questions: a.total_questions,
          percentage: pct,
          time_taken_seconds: a.time_taken_seconds,
          name: profile?.full_name || profile?.display_name || "",
          email: profile?.email || "",
          avatar_url: profile?.avatar_url,
          academic_level: profile?.academic_level,
          rank: i + 1,
        };
      });

      // Ghost owner / developer is never shown on the honor roll.
      setStudents(entries.filter((e) => !isDeveloperEmail(e.email)));
    } catch {
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [selectedQuizId, topN]);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  // Download leaderboard PNG via canvas
  const handleDownloadPng = async () => {
    if (students.length === 0 || !selectedQuiz) return;
    setGeneratingPng(true);
    try {
      const blob = await renderBannerToCanvas(selectedQuiz.title, students, topN, language);
      triggerDownload(blob, `leaderboard-${selectedQuiz.title.replace(/\s+/g, "_")}.png`);
    } catch {
      // ignore
    } finally {
      setGeneratingPng(false);
    }
  };

  // Issue certificates
  const handleIssueCertificates = async () => {
    if (students.length === 0) return;
    setIssuing(true);
    const newIds = new Set(issuedIds);
    let issuedCount = 0;

    try {
      for (const s of students) {
        if (issuedIds.has(s.user_id)) continue;
        try {
          const hash = [...Array(32)].map(() => Math.random().toString(36)[2]).join("");
          await supabase.from("issued_certificates").insert({
            student_id: s.user_id,
            quiz_id: selectedQuizId,
            rank: s.rank,
            score: s.percentage,
            hash_signature: hash,
            issued_at: new Date().toISOString(),
          });
          newIds.add(s.user_id);
          issuedCount++;
        } catch {
          // issued_certificates unavailable — fallback to profiles.certificates
          // through the admin-only SECURITY DEFINER RPC (column grants would
          // block a direct profiles UPDATE even for admins).
          try {
            const { data, error } = await supabase.rpc("admin_issue_certificate", {
              p_student_id: s.user_id,
              p_quiz_id: selectedQuizId,
              p_rank: s.rank,
              p_score: s.percentage,
            });
            if (error) throw error;
            if (data?.success === false) {
              throw new Error(data?.error || data?.message || "Certificate fallback failed");
            }
            newIds.add(s.user_id);
            issuedCount++;
          } catch {
            // both paths failed — continue with the next student
          }
        }
      }
      setIssuedIds(newIds);
    } finally {
      setIssuing(false);
    }
  };

  const handleViewCertificate = (student: StudentEntry) => {
    setSelectedStudent(student);
    setShowCertModal(true);
  };

  const handleDownloadCertificate = async () => {
    if (!selectedStudent || !selectedQuiz) return;
    try {
      const blob = await renderCertificateToCanvas(selectedStudent, selectedQuiz.title, language);
      triggerDownload(blob, `certificate-${selectedStudent.name.replace(/\s+/g, "_")}.png`);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800 dark:text-foreground">
              Honor Roll
            </h2>
            <p className="text-sm text-slate-400 dark:text-muted-foreground mt-0.5">
              Honor Roll Hub — Quiz leaderboard &amp; digital certificates
            </p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-card rounded-2xl p-5 border border-slate-100 dark:border-border shadow-sm dark:shadow-none">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Quiz selector */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">
              Select Quiz
            </label>
            <select
              value={selectedQuizId}
              onChange={(e) => setSelectedQuizId(e.target.value)}
              className="appearance-none w-full text-sm px-3 py-2.5 rounded-xl border border-border bg-card text-slate-700 dark:text-muted-foreground hover:border-blue-300 dark:hover:border-blue-500/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 transition cursor-pointer"
            >
              <option value="">-- Select a Quiz --</option>
              {quizzes.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.title} ({q.year || q.subject})
                </option>
              ))}
            </select>
          </div>

          {/* Top N selector */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">
              Top N
            </label>
            <div className="flex gap-2">
              {TOP_OPTIONS.map((n) => (
                <button
                  key={n}
                  onClick={() => setTopN(n)}
                  className={`flex-1 px-3 py-2.5 text-sm font-medium rounded-xl border transition-all ${
                    topN === n
                      ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                      : "bg-card text-muted-foreground border-border hover:border-blue-300 dark:hover:border-blue-500/40 hover:text-blue-600 dark:hover:text-blue-400"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Refresh */}
          <div className="flex items-end">
            <button
              onClick={loadLeaderboard}
              disabled={!selectedQuizId || loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-muted-foreground bg-slate-50 dark:bg-muted border border-border rounded-xl hover:bg-muted disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {!selectedQuizId ? (
        <div className="text-center py-20 text-slate-400 dark:text-muted-foreground">
          <Search className="w-16 h-16 mx-auto mb-4 text-slate-300 dark:text-slate-200" />
          <p className="text-lg font-medium">Select a quiz to view the honor roll</p>
        </div>
      ) : loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-2 border-blue-200 dark:border-blue-500/30 border-t-blue-600" />
        </div>
      ) : students.length === 0 ? (
        <div className="text-center py-20 text-slate-400 dark:text-muted-foreground">
          <Users className="w-16 h-16 mx-auto mb-4 text-slate-300 dark:text-slate-200" />
          <p className="text-lg font-medium">No submissions found for this quiz yet</p>
          <p className="text-sm mt-2 text-slate-400 dark:text-muted-foreground">
            Once students take the quiz, results will appear here
          </p>
        </div>
      ) : (
        <>
          {/* Leaderboard Banner Preview */}
          <div className="bg-card rounded-2xl p-5 border border-slate-100 dark:border-border shadow-sm dark:shadow-none" ref={bannerRef}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-600 dark:text-muted-foreground flex items-center gap-2">
                <Trophy className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                Leaderboard Preview
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={handleDownloadPng}
                  disabled={generatingPng}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-500/15 disabled:opacity-50 transition-colors"
                >
                  {generatingPng ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ImageDown className="w-3.5 h-3.5" />
                  )}
                  Download as PNG
                </button>
                <button
                  onClick={handleIssueCertificates}
                  disabled={issuing}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-500/15 disabled:opacity-50 transition-colors"
                >
                  {issuing ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ScrollText className="w-3.5 h-3.5" />
                  )}
                  Issue Digital Certificates
                </button>
              </div>
            </div>

            {/* Leaderboard table */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-border">
                    <th className="text-center px-3 py-2.5 text-xs font-semibold text-muted-foreground w-12">#</th>
                    <th className="text-left px-3 py-2.5 text-xs font-semibold text-muted-foreground">Student</th>
                    <th className="text-center px-3 py-2.5 text-xs font-semibold text-muted-foreground">Score</th>
                    <th className="text-center px-3 py-2.5 text-xs font-semibold text-muted-foreground">Grade</th>
                    <th className="text-center px-3 py-2.5 text-xs font-semibold text-muted-foreground">Time</th>
                    <th className="text-center px-3 py-2.5 text-xs font-semibold text-muted-foreground">Certificate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-border">
                  {students.map((s, i) => {
                    const isIssued = issuedIds.has(s.user_id);
                    return (
                      <tr key={s.user_id} className="hover:bg-slate-50 dark:hover:bg-muted transition-colors">
                        <td className="text-center px-3 py-3">
                          {i === 0 ? (
                            <span className="text-lg">🥇</span>
                          ) : i === 1 ? (
                            <span className="text-lg">🥈</span>
                          ) : i === 2 ? (
                            <span className="text-lg">🥉</span>
                          ) : (
                            <span className="text-sm text-slate-400 dark:text-muted-foreground">#{s.rank}</span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center text-xs font-bold text-white">
                              {(s.name?.[0] || s.email?.[0] || "?").toUpperCase()}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-slate-700 dark:text-muted-foreground">
                                {s.name || s.email?.split("@")[0] || "Student"}
                              </p>
                              {s.academic_level && (
                                <p className="text-[10px] text-slate-400 dark:text-muted-foreground">{isDeveloperEmail(s.email) ? 'Developer' : s.academic_level}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="text-center px-3 py-3">
                          <span
                            className={`text-sm font-bold tabular-nums ${
                              s.percentage >= 90
                                ? "text-emerald-600 dark:text-emerald-400"
                                : s.percentage >= 75
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-red-500 dark:text-red-400"
                            }`}
                          >
                            {s.percentage}%
                          </span>
                          <div className="w-20 h-1.5 bg-muted rounded-full mx-auto mt-1 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                s.percentage >= 90
                                  ? "bg-emerald-500"
                                  : s.percentage >= 75
                                    ? "bg-amber-500"
                                    : "bg-red-500"
                              }`}
                              style={{ width: `${s.percentage}%` }}
                            />
                          </div>
                        </td>
                        <td className="text-center px-3 py-3 text-muted-foreground text-sm">
                          {s.score}/{s.total_questions}
                        </td>
                        <td className="text-center px-3 py-3 text-muted-foreground text-sm">
                          <div className="flex items-center justify-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatTime(s.time_taken_seconds)}
                          </div>
                        </td>
                        <td className="text-center px-3 py-3">
                          {isIssued ? (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                              <FileCheck className="w-3.5 h-3.5" />
                              Issued
                            </span>
                          ) : (
                            <button
                              onClick={() => handleViewCertificate(s)}
                              className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
                            >
                              <Award className="w-3.5 h-3.5" />
                              View
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Issuance summary */}
          {issuedIds.size > 0 && (
            <div className="flex items-center gap-2 px-4 py-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-lg text-emerald-600 dark:text-emerald-400 text-sm">
              <CheckCircle className="w-4 h-4" />
              {issuedIds.size} digital certificate(s) issued successfully
            </div>
          )}
        </>
      )}

      {/* Certificate Modal */}
      {showCertModal && selectedStudent && selectedQuiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4" onClick={() => setShowCertModal(false)}>
          <div className="relative w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
            {/* Certificate card */}
            <div className="relative bg-card rounded-2xl border border-border shadow-xl dark:shadow-none p-1">
              <div className="bg-gradient-to-br from-slate-50 to-white dark:from-card dark:to-muted rounded-xl p-8 border border-slate-100 dark:border-border text-center">
                {/* Decorative top */}
                <div className="flex justify-center gap-2 mb-6">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="w-8 h-0.5 bg-blue-300 rounded-full" />
                  ))}
                </div>

                {/* Icon */}
                <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-blue-50 dark:bg-blue-500/10 border-2 border-blue-200 dark:border-blue-500/30 flex items-center justify-center">
                  <Star className="w-10 h-10 text-blue-500 dark:text-blue-400" />
                </div>

                {/* Platform */}
                <p className="text-sm text-blue-500 dark:text-blue-400 tracking-widest uppercase mb-2">Al-Nazir Platform</p>

                {/* Title */}
                <h3 className="text-2xl font-bold text-slate-800 dark:text-foreground mb-2">Certificate of Excellence</h3>

                {/* Body */}
                <p className="text-muted-foreground mb-1">This is proudly presented to</p>
                <p className="text-3xl font-bold text-blue-600 dark:text-blue-400 mb-3">
                  {selectedStudent.name || selectedStudent.email?.split("@")[0] || "Student"}
                </p>

                <p className="text-muted-foreground mb-1">
                  for outstanding performance in
                </p>
                <p className="text-lg font-semibold text-slate-800 dark:text-foreground mb-4">
                  {selectedQuiz.title}
                </p>

                {/* Score */}
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-full text-emerald-600 dark:text-emerald-400 text-sm font-bold mb-6">
                  <Trophy className="w-4 h-4" />
                  Score: {selectedStudent.percentage}%
                </div>

                {/* Date + hash */}
                <div className="text-xs text-slate-400 dark:text-muted-foreground space-y-1 mt-4">
                  <p>Issued on: {formatDate(new Date(), language)}</p>
                  <p className="font-mono">
                    {[...Array(16)].map(() => Math.random().toString(36)[2]).join("").toUpperCase()}
                  </p>
                </div>

                {/* Decorative bottom */}
                <div className="flex justify-center gap-2 mt-6">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="w-8 h-0.5 bg-blue-300 rounded-full" />
                  ))}
                </div>

                {/* Actions */}
                <div className="flex justify-center gap-3 mt-6">
                  <button
                    onClick={handleDownloadCertificate}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 rounded-lg shadow-md dark:shadow-none shadow-blue-100 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    Download Certificate
                  </button>
                  <button
                    onClick={() => setShowCertModal(false)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 dark:text-muted-foreground bg-muted border border-border rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
