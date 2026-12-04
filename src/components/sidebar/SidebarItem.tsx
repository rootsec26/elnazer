import type { ReactNode } from "react";
import { Link } from "react-router-dom";

/** Base classes shared by every sidebar row (rail item, drawer item, custom rows). */
export const SIDEBAR_ROW_CLASS =
  "group/item relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 transition-colors duration-150 ease-out";

export function sidebarIconClass(active: boolean): string {
  return `relative flex h-5 w-5 shrink-0 items-center justify-center transition-colors duration-150 ${
    active
      ? "text-blue-600 dark:text-sky-300"
      : "text-slate-500 group-hover/item:text-blue-600 dark:text-slate-400 dark:group-hover/item:text-sky-300"
  }`;
}

export function sidebarLabelClass(collapsed: boolean, active: boolean): string {
  const reveal = collapsed
    ? "max-w-0 opacity-0 group-hover/rail:max-w-[180px] group-focus-within/rail:max-w-[180px] group-hover/rail:opacity-100 group-focus-within/rail:opacity-100"
    : "max-w-[180px] opacity-100";
  return `relative overflow-hidden whitespace-nowrap text-sm font-semibold transition-all duration-150 ease-out motion-reduce:transition-none ${reveal} ${
    active ? "text-blue-700 dark:text-sky-200" : "text-slate-600 dark:text-slate-300"
  }`;
}

/**
 * Decorative background layers for a sidebar row: the hover/active pill and
 * the thin active indicator bar on the inner edge. Must be rendered inside an
 * element carrying the `group/item` + `relative` classes (see SIDEBAR_ROW_CLASS).
 */
export function SidebarRowBackground({ active = false }: { active?: boolean; collapsed?: boolean }) {
  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1 bottom-1 inset-x-1 rounded-xl transition-colors duration-150 ease-out motion-reduce:transition-none ${
          active
            ? "bg-blue-50 dark:bg-sky-400/10"
            : "bg-transparent group-hover/item:bg-slate-100/80 dark:group-hover/item:bg-white/[0.06]"
        }`}
      />
      {active && (
        <span
          aria-hidden="true"
          className="absolute bottom-1.5 left-1 top-1.5 w-[3px] rounded-full bg-blue-500 shadow-[0_0_8px_rgba(56,189,248,0.8)] dark:bg-sky-400"
        />
      )}
    </>
  );
}

interface SidebarItemProps {
  icon: ReactNode;
  label: string;
  to?: string;
  onClick?: () => void;
  active?: boolean;
  /** true = icon-rail mode (labels reveal on rail hover/focus); false = always show labels (drawer). */
  collapsed?: boolean;
  badge?: ReactNode;
  ariaLabel?: string;
}

export function SidebarItem({
  icon,
  label,
  to,
  onClick,
  active = false,
  collapsed = true,
  badge,
  ariaLabel,
}: SidebarItemProps) {
  const cls = `${SIDEBAR_ROW_CLASS} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/60`;
  const inner = (
    <>
      <SidebarRowBackground active={active} collapsed={collapsed} />
      <span className={sidebarIconClass(active)}>{icon}</span>
      <span className={sidebarLabelClass(collapsed, active)}>{label}</span>
      {badge ? <span className="relative shrink-0">{badge}</span> : null}
    </>
  );

  if (to) {
    return (
      <Link to={to} onClick={onClick} aria-label={ariaLabel ?? label} title={label} className={cls}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} aria-label={ariaLabel ?? label} title={label} className={`${cls} text-start`}>
      {inner}
    </button>
  );
}
