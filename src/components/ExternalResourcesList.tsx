import React from "react";
import { useLanguage } from "../contexts/LanguageContext";

interface Resource {
  title: string;
  url: string;
  type: string;
}

export default function ExternalResourcesList() {
  const { language, t, dir } = useLanguage();

  // Placeholder data – in a real app this would come from an API or database
  const placeholderResources: Resource[] = [
    {
      title: language === "ar" ? "مقدمة يوتيوب" : "YouTube Intro",
      url: "https://www.youtube.com/watch?v=example1",
      type: "YouTube",
    },
    {
      title: language === "ar" ? "شرائح جوجل درايف" : "Google Drive Slides",
      url: "https://drive.google.com/file/d/example2/view",
      type: "Drive",
    },
    {
      title: language === "ar" ? "دليل PDF" : "PDF Handbook",
      url: "https://example.com/handbook.pdf",
      type: "PDF",
    },
  ];

  const typeLabel = (type: string) =>
    type === "YouTube"
      ? language === "ar"
        ? "يوتيوب"
        : "YouTube"
      : type === "Drive"
      ? language === "ar"
        ? "درايف"
        : "Drive"
      : "PDF";

  return (
    <div className="modern-card p-6">
      <h2 className="text-xl font-bold text-slate-900 dark:text-foreground dark:text-white mb-4">
        {language === "ar" ? "روابط خارجية" : "External Resources"}
      </h2>
      <ul className="space-y-2">
        {placeholderResources.map((res, idx) => (
          <li key={idx} className="flex items-center gap-2">
            <a
              href={res.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-blue hover:underline"
            >
              {res.title}
            </a>
            <span className="text-sm text-muted-foreground dark:text-slate-400">
              ({typeLabel(res.type)})
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}