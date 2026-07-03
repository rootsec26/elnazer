import React from "react";

interface Resource {
  title: string;
  url: string;
  type: string;
}

// Placeholder data – in a real app this would come from an API or database
const placeholderResources: Resource[] = [
  { title: "YouTube Intro", url: "https://www.youtube.com/watch?v=example1", type: "YouTube" },
  { title: "Google Drive Slides", url: "https://drive.google.com/file/d/example2/view", type: "Drive" },
  { title: "PDF Handbook", url: "https://example.com/handbook.pdf", type: "PDF" },
];

export default function ExternalResourcesList() {
  return (
    <div className="modern-card p-6">
      <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
        External Resources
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
            <span className="text-sm text-slate-500 dark:text-slate-400">
              ({res.type})
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}