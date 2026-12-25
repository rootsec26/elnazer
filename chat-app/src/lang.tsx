import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
import { translate, type Dict, type Lang } from "./i18n";

export type TFunc = (key: keyof Dict, vars?: Record<string, string>) => string;

interface LangValue {
  lang: Lang;
  dir: "rtl" | "ltr";
  setLang: (l: Lang) => void;
  toggleLang: () => void;
  t: TFunc;
}

const LangContext = createContext<LangValue | null>(null);

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem("chat-lang");
    if (saved === "ar" || saved === "en") return saved;
  } catch { /* best-effort */ }
  return navigator.language?.toLowerCase().startsWith("ar") ? "ar" : "en";
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const dir = lang === "ar" ? "rtl" : "ltr";

  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem("chat-lang", l);
    } catch { /* best-effort */ }
  };

  const value: LangValue = {
    lang,
    dir,
    setLang,
    toggleLang: () => setLang(lang === "ar" ? "en" : "ar"),
    t: (key, vars) => translate(lang, key, vars),
  };

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang(): LangValue {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error("useLang must be used inside LangProvider");
  return ctx;
}
