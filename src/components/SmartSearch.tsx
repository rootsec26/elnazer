import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Video,
  FileText,
  HelpCircle,
  Trophy,
  FileStack,
  Layers,
  GraduationCap,
  X,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";
import {
  getAllSystems,
  getContentLevel,
  buildRouteId,
} from "../constants/systems";
import { useAcademicSystems } from "../hooks/useAcademicSystems";

const DEBOUNCE_MS = 300;
const MAX_RESULTS = 12;

type StageFilter = string; // "all" | system id
type TypeFilter = "all" | "video" | "pdf" | "quiz" | "summary";

type ResultKind = "unit" | "video" | "file" | "quiz" | "summary" | "course";

interface SearchResult {
  id: string;
  kind: ResultKind;
  title: string;
  subtitle?: string;
  levelLabel?: string;
  url: string;
  score: number;
}

interface SmartSearchProps {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
}

/* ---------- helpers ---------- */

const sanitizeTerm = (raw: string) =>
  raw.replace(/[(),."%_\\]/g, " ").replace(/\s+/g, " ").trim();

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query.trim() || !text) return <>{text}</>;
  const parts = text.split(new RegExp(`(${escapeRegex(query)})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase() ? (
          <mark
            key={i}
            className="bg-amber-300/80 text-inherit rounded px-0.5 dark:bg-amber-400/40"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

/** Reverse-map a unit row to its /level/:levelId/unit/:unitId route. */
function unitRoute(unit: {
  id: string;
  system?: string | null;
  secondary_level?: string | null;
}): string {
  const systems = getAllSystems();
  const level = unit.secondary_level || "";
  for (const sys of systems) {
    for (const grade of sys.grades) {
      if (getContentLevel(sys.id, grade) === level) {
        return `/level/${buildRouteId(sys.id, grade)}/unit/${unit.id}`;
      }
    }
  }
  const fallbackSystem = unit.system || "general";
  const def =
    systems.find((s) => s.id === fallbackSystem)?.defaultGrade || "1";
  return `/level/${buildRouteId(fallbackSystem, def)}/unit/${unit.id}`;
}

/** Route id ("azhari-2") for a DB content-level string ("Azhari 2nd Secondary"). */
function contentLevelRouteId(
  secondaryLevel?: string | null,
  system?: string | null
): string {
  const level = secondaryLevel || "";
  for (const sys of getAllSystems()) {
    for (const grade of sys.grades) {
      if (getContentLevel(sys.id, grade) === level) {
        return buildRouteId(sys.id, grade);
      }
    }
  }
  const sysId = system || "general";
  const def =
    getAllSystems().find((s) => s.id === sysId)?.defaultGrade || "1";
  return buildRouteId(sysId, def);
}

/** Deep link to the unit content page used by UnitContentPage. */
function unitContentUrl(
  secondaryLevel?: string | null,
  unitName?: string | null,
  system?: string | null
): string {
  const routeId = contentLevelRouteId(secondaryLevel, system);
  const unit = unitName ? encodeURIComponent(unitName) : "";
  return `/level/${routeId}/unit/${unit}/content`;
}

/** Academic-level strings that belong to a stage (for courses.academic_level). */
function stageAcademicLevels(stage: string): Set<string> {
  const out = new Set<string>();
  if (stage === "all") return out;
  for (const sys of getAllSystems()) {
    if (sys.id !== stage) continue;
    for (const grade of sys.grades) {
      const cl = getContentLevel(sys.id, grade);
      if (cl) out.add(cl);
    }
  }
  out.add(stage); // dynamic stage slug
  return out;
}

const KIND_ICON: Record<ResultKind, typeof Video> = {
  unit: Layers,
  video: Video,
  file: FileText,
  quiz: HelpCircle,
  summary: FileStack,
  course: GraduationCap,
};

const KIND_COLOR: Record<ResultKind, string> = {
  unit: "bg-indigo-50 text-indigo-600 border-indigo-100 dark:bg-indigo-500/10 dark:text-indigo-300 dark:border-indigo-500/30",
  video: "bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/30",
  file: "bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30",
  quiz: "bg-amber-50 text-amber-600 border-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30",
  summary: "bg-violet-50 text-violet-600 border-violet-100 dark:bg-violet-500/10 dark:text-violet-300 dark:border-violet-500/30",
  course: "bg-sky-50 text-sky-600 border-sky-100 dark:bg-sky-500/10 dark:text-sky-300 dark:border-sky-500/30",
};

/* Tiny Levenshtein for spelling suggestions (bounded). */
function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(
        dp[j] + 1,
        dp[j - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      prev = tmp;
    }
  }
  return dp[b.length];
}

const SUGGESTION_DICTIONARY = [
  // Arabic
  "نحو", "قواعد", "أزهرية", "ازهرية", "بكالوريا", "إعدادي", "اعدادي",
  "ثانوي", "مستر", "ميدو", "فيزياء", "كيمياء", "أحياء", "احياء", "لغة",
  "انجليزي", "إنجليزي", "مراجعة", "امتحان", "اختبار", "ملخص", "فيديو",
  "تاريخ", "جغرافيا", "رياضيات", "دين", "نظرة", "شرح", "محاضرة",
  // English
  "english", "grammar", "physics", "chemistry", "biology", "math",
  "exam", "quiz", "summary", "video", "pdf", "lesson", "unit", "course",
  "azhari", "baccalaureate", "preparatory", "secondary", "mido", "master",
];

function spellingSuggestions(query: string): string[] {
  const tokens = query.toLowerCase().split(/\s+/).filter((t) => t.length >= 3);
  if (!tokens.length) return [];
  const out = new Set<string>();
  for (const token of tokens) {
    for (const word of SUGGESTION_DICTIONARY) {
      const w = word.toLowerCase();
      if (w === token || w.includes(token) || token.includes(w)) continue;
      const dist = editDistance(token, w);
      const threshold = token.length >= 6 ? 2 : 1;
      if (dist <= threshold) out.add(word);
      if (out.size >= 3) break;
    }
    if (out.size >= 3) break;
  }
  return Array.from(out).slice(0, 3);
}

/* ---------- component ---------- */

export function SmartSearch({
  value,
  onChange,
  placeholder,
  className = "",
}: SmartSearchProps) {
  const { language } = useLanguage();
  const navigate = useNavigate();
  // Hydrates the dynamic-stage registry so stage chips & unit routes resolve.
  const { dynamicSystems } = useAcademicSystems();
  const isAr = language === "ar";

  const [innerValue, setInnerValue] = useState("");
  const query = value !== undefined ? value : innerValue;

  const [stage, setStage] = useState<StageFilter>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [open, setOpen] = useState(false);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);

  const stageOptions = useMemo(() => {
    const core = [
      { id: "all", ar: "الكل", en: "All" },
      { id: "azhari", ar: "أزهرية", en: "Azhari" },
      { id: "baccalaureate", ar: "بكالوريا", en: "Baccalaureate" },
      { id: "preparatory", ar: "إعدادي", en: "Preparatory" },
      { id: "general", ar: "عام", en: "General" },
    ];
    const dynamic = dynamicSystems
      .filter((s) => s.isActive)
      .map((s) => ({
        id: s.id,
        ar: s.nameAr || s.id,
        en: s.nameEn || s.id,
      }));
    return [...core, ...dynamic];
  }, [dynamicSystems]);

  const typeOptions: { id: TypeFilter; ar: string; en: string }[] = [
    { id: "all", ar: "الكل", en: "All" },
    { id: "video", ar: "فيديو", en: "Video" },
    { id: "pdf", ar: "PDF", en: "PDF" },
    { id: "quiz", ar: "اختبار", en: "Quiz" },
    { id: "summary", ar: "ملخص", en: "Summary" },
  ];

  const setQuery = useCallback(
    (v: string) => {
      if (value === undefined) setInnerValue(v);
      onChange?.(v);
    },
    [value, onChange]
  );

  const runSearch = useCallback(async () => {
    const term = sanitizeTerm(query);
    const requestId = ++requestIdRef.current;
    if (term.length < 2) {
      setResults([]);
      setSearched(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    setSearched(true);
    const like = `%${term}%`;
    const want = {
      units: typeFilter === "all",
      items: typeFilter !== "summary",
      summaries: typeFilter === "all" || typeFilter === "summary",
      quizzes: typeFilter === "all" || typeFilter === "quiz",
      courses: typeFilter === "all",
      courseVideos: typeFilter === "all" || typeFilter === "video",
      courseFiles: typeFilter === "all" || typeFilter === "pdf",
      courseSummaries: typeFilter === "all" || typeFilter === "summary",
    };
    const stageFilterActive = stage !== "all";
    const empty = Promise.resolve({ data: [] as any[], error: null });

    const settled = await Promise.allSettled([
      want.units
        ? (() => {
            let q = supabase
              .from("units")
              .select("*")
              .or(`unit_name.ilike.${like},description.ilike.${like}`)
              .limit(6);
            if (stageFilterActive) q = q.eq("system", stage);
            return q;
          })()
        : empty,
      want.items
        ? (() => {
            let q = supabase
              .from("content_items")
              .select("*")
              .or(`title.ilike.${like},description.ilike.${like},url.ilike.${like}`)
              .limit(14);
            if (typeFilter === "video") q = q.eq("type", "video");
            else if (typeFilter === "pdf") q = q.eq("type", "file");
            else if (typeFilter === "quiz") q = q.eq("type", "quiz");
            return q;
          })()
        : empty,
      want.summaries
        ? (() => {
            let q = supabase
              .from("summaries")
              .select("id,title,subject,year,department,contributor_name,system,status")
              .eq("status", "approved")
              .or(`title.ilike.${like},subject.ilike.${like},contributor_name.ilike.${like}`)
              .limit(5);
            if (stageFilterActive) q = q.eq("system", stage);
            return q;
          })()
        : empty,
      want.quizzes
        ? (() => {
            let q = supabase
              .from("quizzes")
              .select("id,title,description,subject,year,system,status,secondary_level,unit_name")
              .eq("status", "published")
              .or(`title.ilike.${like},description.ilike.${like},subject.ilike.${like},unit_name.ilike.${like}`)
              .limit(5);
            if (stageFilterActive) q = q.eq("system", stage);
            return q;
          })()
        : empty,
      want.courses
        ? supabase
            .from("courses")
            .select("*")
            .eq("is_published", true)
            .or(`title.ilike.${like},description.ilike.${like}`)
            .limit(5)
        : empty,
      // Lesson content tables used by UnitContentPage (keyed by level + unit name)
      want.courseVideos
        ? (() => {
            let q = supabase
              .from("course_videos")
              .select("id,title,description,secondary_level,unit_name,system")
              .or(`title.ilike.${like},description.ilike.${like},unit_name.ilike.${like}`)
              .limit(8);
            if (stageFilterActive) q = q.eq("system", stage);
            return q;
          })()
        : empty,
      want.courseFiles
        ? (() => {
            let q = supabase
              .from("course_files")
              .select("id,title,description,file_type,file_url,secondary_level,unit_name,system")
              .or(`title.ilike.${like},description.ilike.${like},unit_name.ilike.${like},file_url.ilike.${like}`)
              .limit(8);
            if (stageFilterActive) q = q.eq("system", stage);
            return q;
          })()
        : empty,
      want.courseSummaries
        ? (() => {
            let q = supabase
              .from("course_summaries")
              .select("id,title,secondary_level,unit_name,system")
              .or(`title.ilike.${like},unit_name.ilike.${like}`)
              .limit(5);
            if (stageFilterActive) q = q.eq("system", stage);
            return q;
          })()
        : empty,
    ]);

    if (requestId !== requestIdRef.current) return;

    const val = <T,>(r: PromiseSettledResult<{ data: T[] | null; error: unknown }>) =>
      r.status === "fulfilled" && !r.value.error ? (r.value.data || []) : [];

    const unitsRows = val(settled[0]) as any[];
    const itemRows = val(settled[1]) as any[];
    const summaryRows = val(settled[2]) as any[];
    const quizRows = val(settled[3]) as any[];
    const courseRows = val(settled[4]) as any[];
    const courseVideoRows = val(settled[5]) as any[];
    const courseFileRows = val(settled[6]) as any[];
    const courseSummaryRows = val(settled[7]) as any[];

    const lower = term.toLowerCase();
    const scoreText = (title: string, extra = "") => {
      const t = (title || "").toLowerCase();
      const e = (extra || "").toLowerCase();
      if (t === lower) return 100;
      if (t.startsWith(lower)) return 80;
      if (t.includes(lower)) return 60;
      if (e.includes(lower)) return 30;
      return 10;
    };

    const out: SearchResult[] = [];

    // units → their page
    for (const u of unitsRows) {
      const title = u.unit_name || u.title || u.name || "";
      if (!title) continue;
      out.push({
        id: `unit-${u.id}`,
        kind: "unit",
        title,
        subtitle: u.description || u.secondary_level || undefined,
        levelLabel: u.secondary_level || undefined,
        url: unitRoute(u),
        score: scoreText(title, u.description),
      });
    }

    // content_items → resolve parent unit for link + stage filter
    if (itemRows.length) {
      const unitIds = Array.from(
        new Set(itemRows.map((i) => i.unit_id).filter(Boolean).map(String))
      );
      const unitMap = new Map<string, any>();
      if (unitIds.length) {
        try {
          const { data: unitsData } = await supabase
            .from("units")
            .select("id, unit_name, secondary_level, system")
            .in("id", unitIds);
          for (const u of unitsData || []) unitMap.set(String(u.id), u);
        } catch {
          /* unit lookup is best-effort */
        }
      }

      const allowedLevels = stageAcademicLevels(stage);
      for (const item of itemRows) {
        const unit = unitMap.get(String(item.unit_id));
        if (stageFilterActive) {
          const itemSystem = item.system || unit?.system;
          const itemLevel = unit?.secondary_level;
          const matches =
            itemSystem === stage ||
            (itemLevel && allowedLevels.has(itemLevel)) ||
            (!unit && !itemSystem); // unknown provenance: keep visible
          if (!matches) continue;
        }
        const kind: ResultKind =
          item.type === "video" ? "video" : item.type === "quiz" ? "quiz" : "file";
        const url = unit
          ? unitRoute(unit)
          : item.system
            ? `/level/${buildRouteId(item.system, "1")}/unit/${item.unit_id}`
            : "/courses";
        out.push({
          id: `item-${item.id}`,
          kind,
          title: item.title || "",
          subtitle: unit?.unit_name || item.description || undefined,
          levelLabel: unit?.secondary_level || undefined,
          url,
          score: scoreText(item.title || "", `${item.description || ""} ${item.url || ""}`),
        });
      }
    }

    for (const s of summaryRows) {
      out.push({
        id: `summary-${s.id}`,
        kind: "summary",
        title: s.title || "",
        subtitle: [s.subject, s.contributor_name].filter(Boolean).join(" • ") || undefined,
        levelLabel: s.year || s.system || undefined,
        url: `/summary/${s.id}`,
        score: scoreText(s.title || "", `${s.subject || ""} ${s.contributor_name || ""}`),
      });
    }

    for (const qz of quizRows) {
      out.push({
        id: `quiz-${qz.id}`,
        kind: "quiz",
        title: qz.title || "",
        subtitle: qz.description || qz.subject || undefined,
        levelLabel: qz.year || qz.system || undefined,
        url: `/quiz-play/${qz.id}`,
        score: scoreText(qz.title || "", `${qz.description || ""} ${qz.subject || ""}`),
      });
    }

    // course_videos / course_files / course_summaries — the lesson content
    // tables rendered by UnitContentPage (keyed by secondary_level + unit_name)
    for (const v of courseVideoRows) {
      out.push({
        id: `cvideo-${v.id}`,
        kind: "video",
        title: v.title || "",
        subtitle: [v.unit_name, v.secondary_level].filter(Boolean).join(" • ") || v.description || undefined,
        levelLabel: v.secondary_level || v.system || undefined,
        url: unitContentUrl(v.secondary_level, v.unit_name, v.system),
        score: scoreText(v.title || "", `${v.description || ""} ${v.unit_name || ""}`),
      });
    }

    for (const f of courseFileRows) {
      out.push({
        id: `cfile-${f.id}`,
        kind: "file",
        title: f.title || "",
        subtitle: [f.unit_name, f.file_type].filter(Boolean).join(" • ") || f.description || undefined,
        levelLabel: f.secondary_level || f.system || undefined,
        url: unitContentUrl(f.secondary_level, f.unit_name, f.system),
        score: scoreText(f.title || "", `${f.description || ""} ${f.file_url || ""} ${f.unit_name || ""}`),
      });
    }

    for (const cs of courseSummaryRows) {
      out.push({
        id: `csummary-${cs.id}`,
        kind: "summary",
        title: cs.title || "",
        subtitle: [cs.unit_name, cs.secondary_level].filter(Boolean).join(" • ") || undefined,
        levelLabel: cs.secondary_level || cs.system || undefined,
        url: unitContentUrl(cs.secondary_level, cs.unit_name, cs.system),
        score: scoreText(cs.title || "", `${cs.unit_name || ""}`),
      });
    }

    const courseLevels = stageAcademicLevels(stage);
    for (const c of courseRows) {
      if (stageFilterActive) {
        const lvl = c.academic_level;
        const sysMatch = !c.system || c.system === stage;
        const lvlMatch = !lvl || courseLevels.has(lvl) || lvl === stage;
        if (!(sysMatch && lvlMatch)) continue;
      }
      out.push({
        id: `course-${c.id}`,
        kind: "course",
        title: c.title || "",
        subtitle: c.description || c.instructor_name || undefined,
        levelLabel: c.academic_level || undefined,
        url: `/courses/${c.id}`,
        score: scoreText(c.title || "", `${c.description || ""} ${c.instructor_name || ""}`),
      });
    }

    out.sort((a, b) => b.score - a.score);
    const trimmed = out.slice(0, MAX_RESULTS);
    setResults(trimmed);
    setLoading(false);
    setOpen(true);
  }, [query, stage, typeFilter]);

  // Debounced trigger
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const term = sanitizeTerm(query);
    if (term.length < 2) {
      setResults([]);
      setSearched(false);
      setLoading(false);
      return;
    }
    debounceRef.current = setTimeout(() => {
      void runSearch();
    }, DEBOUNCE_MS);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, stage, typeFilter, runSearch]);

  // Close on outside click / Escape
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const suggestions = useMemo(() => {
    if (results.length > 0 || loading || !searched) return [];
    return spellingSuggestions(sanitizeTerm(query));
  }, [results.length, loading, searched, query]);

  const kindLabel = (kind: ResultKind): string => {
    switch (kind) {
      case "unit": return isAr ? "وحدة" : "Unit";
      case "video": return isAr ? "فيديو" : "Video";
      case "file": return "PDF";
      case "quiz": return isAr ? "اختبار" : "Quiz";
      case "summary": return isAr ? "ملخص" : "Summary";
      case "course": return isAr ? "مقرر" : "Course";
    }
  };

  const handleResultClick = (r: SearchResult) => {
    setOpen(false);
    navigate(r.url);
  };

  const handleInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && results.length > 0) {
      e.preventDefault();
      handleResultClick(results[0]);
    }
  };

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      {/* Search card */}
      <div className="bg-card border border-border/80 rounded-3xl shadow-sm dark:shadow-none p-3 sm:p-4">
        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 dark:text-muted-foreground absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => {
              if (results.length || searched) setOpen(true);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder={
              placeholder ||
              (isAr
                ? "ابحث في الدروس، المواد، الأساتذة، المواضيع..."
                : "Search lessons, subjects, teachers, topics...")
            }
            className="w-full ps-11 pe-10 py-3 bg-slate-50 dark:bg-muted border border-border rounded-2xl text-sm text-slate-800 dark:text-foreground placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-card transition-all"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setResults([]);
                setSearched(false);
                setOpen(false);
              }}
              className="absolute end-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors"
              aria-label={isAr ? "مسح" : "Clear"}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filter chips — horizontally scrollable on mobile */}
        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="shrink-0 text-[10px] font-extrabold text-slate-400 dark:text-muted-foreground uppercase tracking-wider me-1">
              {isAr ? "المرحلة" : "Stage"}
            </span>
            {stageOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setStage(opt.id);
                  setOpen(true);
                }}
                className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                  stage === opt.id
                    ? "bg-blue-600 border-blue-600 text-white shadow-sm shadow-blue-600/30"
                    : "bg-slate-50 dark:bg-muted border-border text-slate-600 dark:text-muted-foreground hover:border-blue-300 dark:hover:border-blue-500/40 hover:text-blue-700 dark:hover:text-blue-300"
                }`}
              >
                {isAr ? opt.ar : opt.en}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="shrink-0 text-[10px] font-extrabold text-slate-400 dark:text-muted-foreground uppercase tracking-wider me-1">
              {isAr ? "النوع" : "Type"}
            </span>
            {typeOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setTypeFilter(opt.id);
                  setOpen(true);
                }}
                className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                  typeFilter === opt.id
                    ? "bg-indigo-600 border-indigo-600 text-white shadow-sm shadow-indigo-600/30"
                    : "bg-slate-50 dark:bg-muted border-border text-slate-600 dark:text-muted-foreground hover:border-indigo-300 dark:hover:border-indigo-500/40 hover:text-indigo-700 dark:hover:text-indigo-300"
                }`}
              >
                {isAr ? opt.ar : opt.en}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results dropdown */}
      {open && sanitizeTerm(query).length >= 2 && (
        <div className="absolute z-50 inset-x-0 top-full mt-2 bg-card border border-border/80 rounded-2xl shadow-xl dark:shadow-none overflow-hidden">
          {loading ? (
            <div className="p-3 space-y-2">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 px-3 py-2.5 animate-pulse"
                >
                  <div className="w-9 h-9 rounded-xl bg-muted shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 bg-muted rounded-full w-2/3" />
                    <div className="h-2.5 bg-muted rounded-full w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : results.length > 0 ? (
            <>
              <div className="px-4 py-2 border-b border-border/60 flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-400 dark:text-muted-foreground">
                  {results.length} {isAr ? "نتيجة" : "results"}
                </span>
                <Trophy className="w-3.5 h-3.5 text-amber-500" />
              </div>
              <ul className="max-h-[22rem] overflow-y-auto py-1">
                {results.map((r) => {
                  const Icon = KIND_ICON[r.kind];
                  return (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => handleResultClick(r)}
                        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50/70 dark:hover:bg-white/[0.04] transition-colors text-start cursor-pointer"
                      >
                        <span
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${KIND_COLOR[r.kind]}`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-bold text-slate-800 dark:text-foreground truncate">
                            <Highlight text={r.title} query={sanitizeTerm(query)} />
                          </span>
                          {r.subtitle && (
                            <span className="block text-[11px] text-slate-500 dark:text-muted-foreground truncate mt-0.5">
                              <Highlight text={r.subtitle} query={sanitizeTerm(query)} />
                            </span>
                          )}
                        </span>
                        <span className="flex flex-col items-end gap-1 shrink-0">
                          <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-muted-foreground border border-border/60">
                            {kindLabel(r.kind)}
                          </span>
                          {r.levelLabel && (
                            <span className="text-[9px] font-bold text-blue-600 dark:text-blue-400 truncate max-w-[7rem]">
                              {r.levelLabel}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <div className="p-5 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 dark:bg-white/5 border border-border/60 flex items-center justify-center">
                <Search className="w-5 h-5 text-slate-400 dark:text-muted-foreground" />
              </div>
              <p className="text-sm font-bold text-slate-700 dark:text-foreground">
                {isAr
                  ? `مفيش نتائج لـ "${sanitizeTerm(query)}"`
                  : `No results for "${sanitizeTerm(query)}"`}
              </p>
              {suggestions.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="text-[11px] text-slate-400 dark:text-muted-foreground font-semibold">
                    {isAr ? "هل تقصد:" : "Did you mean:"}
                  </span>
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setQuery(s);
                        setOpen(true);
                      }}
                      className="px-3 py-1 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/40 hover:bg-blue-100 dark:hover:bg-blue-500/20 transition-colors cursor-pointer"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default SmartSearch;
