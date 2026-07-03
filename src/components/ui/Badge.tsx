import React from "react";

interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "secondary" | "destructive" | "outline" | "gold" | "superadmin";
  children: React.ReactNode;
}

export const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(
  ({ className = "", variant = "default", children, ...props }, ref) => {
    const baseClasses =
      "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2";

    const variantClasses = {
      default:
        "border-transparent bg-brand-blue text-white hover:bg-brand-blue-bright shadow-[0_0_20px_rgba(96,165,250,0.4)]",
      secondary:
        "border-transparent bg-white/[0.04] text-gray-300 border border-white/[0.08]",
      destructive:
        "border-transparent bg-red-600 text-white hover:bg-red-500 shadow-[0_0_20px_rgba(239,68,68,0.4)]",
      outline: "text-gold border border-gold/30 hover:border-gold/60 hover:bg-gold/10 hover:shadow-[0_0_20px_rgba(226,183,85,0.15)]",
      gold: "border-transparent bg-gold text-obsidian hover:bg-gold-light shadow-[0_0_20px_rgba(226,183,85,0.3)]",
      superadmin: "border border-gold/50 bg-gold/15 text-gold-light hover:bg-gold/25 shadow-[0_0_25px_rgba(226,183,85,0.25)]",
    };

    return (
      <div
        ref={ref}
        className={`${baseClasses} ${variantClasses[variant]} ${className}`}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Badge.displayName = "Badge";
