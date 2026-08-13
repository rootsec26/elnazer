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
        "border-transparent bg-indigo-500 text-white hover:bg-indigo-600 shadow-sm",
      secondary:
        "border-transparent bg-slate-100 text-slate-600",
      destructive:
        "border-transparent bg-red-50 text-red-600 hover:bg-red-100",
      outline: "border-purple-200 text-purple-600 hover:bg-purple-50",
      gold: "border-transparent bg-amber-50 text-amber-600",
      superadmin: "border border-amber-200 bg-amber-50 text-amber-700",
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
