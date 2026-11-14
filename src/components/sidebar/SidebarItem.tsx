import type { ReactNode } from "react";
import { Link } from "react-router-dom";

/** Base classes shared by every sidebar row (rail item, drawer item, custom rows). */
export const SIDEBAR_ROW_CLASS =
  "group/item relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5";

export function sidebarIconClass(active: boolean): string {
  return `relative flex h-5 w-5 shrink-0 items-center justify-center transition-colors duration-200 ${
    active
      ? "text-amber-700 dark:text-amber-300"
      : "text-slate-500 group-hover/item:text-amber-700 dark:text-slate-400 dark:group-hover/item:text-amber-300"
  }`;
}

export function sidebarLabelClass(collapsed: boolean, active: boolean): string {
  const reveal = collapsed
    ? "max-w-0 opacity-0 group-hover/rail:max-w-[180px] group-focus-within/rail:max-w-[180px] group-hover/rail:opacity-100 group-focus-within/rail:opacity-100"
    : "max-w-[180px] opacity-100";
  return `relative overflow-hidden whitespace-nowrap text-sm font-semibold transition-all duration-200 ease-out motion-reduce:transition-none ${reveal} ${
    active ? "text-amber-900 dark:text-amber-200" : "text-slate-600 dark:text-slate-300"
  }`;
}

/**
 * Decorative background layers for a sidebar row: the hover/active pill and
 * the thin active indicator bar on the inner edge. Must be rendered inside an
 * element carrying the `group/item` + `relative` classes (see SIDEBAR_ROW_CLASS).
 */
export function SidebarRowBackground({ active = false, collapsed = true }: { active?: boolean; collapsed?: boolean }) {
  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1 bottom-1 inset-x-1 rounded-xl transition-colors duration-200 ease-out motion-reduce:transition-none ${
          active
            ? "bg-amber-100 dark:bg-amber-500/15"
            : "bg-transparent group-hover/item:bg-amber-100/70 dark:group-hover/item:bg-white/10"
        }`}
      />
      {active && (
        <span aria-hidden="true" className="absolute bottom-1 left-1 top-1 w-[3px] rounded-full bg-amber-500 dark:bg-amber-400" />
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
  const cls = `${SIDEBAR_ROW_CLASS} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60`;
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
      <Link to={to} onClick={onClick} aria-label={ariaLabel ?? label} className={cls}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} aria-label={ariaLabel ?? label} className={`${cls} text-start`}>
      {inner}
    </button>
  );
}
