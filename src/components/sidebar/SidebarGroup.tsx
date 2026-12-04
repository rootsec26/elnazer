import type { ReactNode } from "react";

interface SidebarGroupProps {
  /** Optional tiny uppercase label shown above the group (reveals with the rail). */
  label?: string;
  /** true = icon-rail mode; false = drawer (labels always visible). */
  collapsed?: boolean;
  /** Render a thin divider above this group. */
  divided?: boolean;
  children: ReactNode;
}

export function SidebarGroup({ label, collapsed = true, divided = false, children }: SidebarGroupProps) {
  return (
    <div className={divided ? "mt-3 border-t border-slate-200/70 pt-3 dark:border-white/10" : ""}>
      {label ? (
        <div
          className={`px-3 pb-1.5 ps-11 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400 transition-opacity duration-200 dark:text-slate-500 ${
            collapsed
              ? "opacity-0 group-hover/rail:opacity-100 group-focus-within/rail:opacity-100"
              : "opacity-100"
          }`}
        >
          {label}
        </div>
      ) : null}
      <div className="space-y-1">{children}</div>
    </div>
  );
}
