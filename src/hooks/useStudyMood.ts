import { useState, useEffect, useCallback } from "react";

export type StudyMood = "focus" | "relax" | "achievement";

interface MoodConfig {
  gradient: string;
  particleSpeed: number;
  accentColor: string;
  label: string;
}

const MOOD_CONFIGS: Record<StudyMood, MoodConfig> = {
  focus: {
    gradient: "from-indigo-900/30 via-slate-950 to-slate-950",
    particleSpeed: 1.2,
    accentColor: "indigo",
    label: "Deep Focus",
  },
  relax: {
    gradient: "from-blue-900/20 via-slate-950 to-slate-950",
    particleSpeed: 0.6,
    accentColor: "blue",
    label: "Relaxed",
  },
  achievement: {
    gradient: "from-amber-900/20 via-slate-950 to-slate-950",
    particleSpeed: 1.5,
    accentColor: "amber",
    label: "Achievement Unlocked",
  },
};

const STORAGE_KEY = "study-mood";
const MOOD_TIMEOUT_MS = 300000; // 5 minutes auto-reset to focus

export function useStudyMood() {
  const [mood, setMoodState] = useState<StudyMood>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && saved in MOOD_CONFIGS) return saved as StudyMood;
    } catch { /* noop */ }
    return "focus";
  });
  const [lastActivity, setLastActivity] = useState(Date.now());

  const setMood = useCallback((newMood: StudyMood) => {
    setMoodState(newMood);
    setLastActivity(Date.now());
    try {
      localStorage.setItem(STORAGE_KEY, newMood);
    } catch { /* noop */ }
  }, []);

  const triggerAchievement = useCallback(() => {
    setMood("achievement");
    setTimeout(() => setMood("focus"), 8000);
  }, [setMood]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (Date.now() - lastActivity > MOOD_TIMEOUT_MS && mood !== "focus") {
        setMood("focus");
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [lastActivity, mood, setMood]);

  const config = MOOD_CONFIGS[mood];

  return { mood, setMood, triggerAchievement, config };
}
