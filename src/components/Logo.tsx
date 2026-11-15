import React from "react";

interface LogoProps {
  /** Rendered size in px (width & height — the source is square). */
  size?: number;
  /** "icon" = mark only, "full" = mark + wordmark. */
  variant?: "icon" | "full";
  /** Add a white chip behind the mark for dark backgrounds (navy logo). */
  onDark?: boolean;
  className?: string;
  alt?: string;
}

export function Logo({
  size = 40,
  variant = "icon",
  onDark = false,
  className = "",
  alt = "Al-Nazir",
}: LogoProps) {
  const mark = (
    <img
      src="/brand-logo.png"
      alt={alt}
      width={size}
      height={size}
      draggable={false}
      className="block object-contain select-none"
      style={{ width: size, height: size }}
    />
  );

  const icon = onDark ? (
    <span
      className="inline-flex items-center justify-center rounded-2xl bg-white dark:bg-[#0B1530] shadow-md dark:shadow-none"
      style={{ padding: Math.round(size * 0.12) }}
    >
      {mark}
    </span>
  ) : (
    mark
  );

  if (variant === "full") {
    return (
      <span className={`inline-flex items-center gap-2.5 ${className}`}>
        {icon}
        <span className="flex flex-col leading-none text-start">
          <span className="text-base font-black tracking-tight text-[#0B1F4B] dark:text-white">
            Al-Nazir
          </span>
          <span className="mt-1 text-[10px] font-bold text-[#2563EB] dark:text-[#60A5FA]">
            منصة تعلم متميزة
          </span>
        </span>
      </span>
    );
  }

  return <span className={`inline-flex ${className}`}>{icon}</span>;
}
