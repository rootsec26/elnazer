import { useCallback, useRef, type ReactNode } from "react";

interface CursorSpotlightProps {
  children: ReactNode;
  className?: string;
}

export function CursorSpotlight({ children, className = "" }: CursorSpotlightProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    container.style.setProperty("--spotlight-x", `${x}px`);
    container.style.setProperty("--spotlight-y", `${y}px`);
  }, []);

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className={`relative group ${className}`}
      style={{
        "--spotlight-x": "50%",
        "--spotlight-y": "50%",
      } as React.CSSProperties}
    >
      {/* Spotlight overlay */}
      <div
        className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none z-10"
        style={{
          background:
            "radial-gradient(350px circle at var(--spotlight-x) var(--spotlight-y), rgba(99,102,241,0.12), transparent 70%)",
        }}
      />
      {/* Border glow */}
      <div
        className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none z-10"
        style={{
          background:
            "radial-gradient(400px circle at var(--spotlight-x) var(--spotlight-y), rgba(99,102,241,0.15), transparent 60%)",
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
