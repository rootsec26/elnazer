import type { ReactNode } from "react";

interface CursorSpotlightProps {
  children: ReactNode;
  className?: string;
}

/**
 * Static hover glow — no mousemove listeners, no per-frame style writes.
 * The radial highlight sits centered and fades in on hover via CSS only.
 */
export function CursorSpotlight({ children, className = "" }: CursorSpotlightProps) {
  return (
    <div className={`relative group ${className}`}>
      {/* Spotlight overlay */}
      <div
        className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none z-10"
        style={{
          background:
            "radial-gradient(350px circle at 50% 50%, rgba(99,102,241,0.12), transparent 70%)",
        }}
      />
      {/* Border glow */}
      <div
        className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none z-10"
        style={{
          background:
            "radial-gradient(400px circle at 50% 50%, rgba(99,102,241,0.15), transparent 60%)",
          WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
          padding: "1px",
        }}
      />
      {children}
    </div>
  );
}
