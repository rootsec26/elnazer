import React from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:
    | "default"
    | "destructive"
    | "outline"
    | "secondary"
    | "ghost"
    | "link";
  size?: "default" | "sm" | "lg" | "icon";
  children: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className = "",
      variant = "default",
      size = "default",
      children,
      ...props
    },
    ref
  ) => {
    const baseClasses =
      "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";

    const variantClasses = {
      default: "bg-gold text-obsidian hover:bg-gold-light border border-gold shadow-[0_0_20px_rgba(226,183,85,0.15)] transition-all duration-300 font-semibold",
      destructive:
        "bg-red-600/20 text-red-400 hover:bg-red-600/30 border border-red-500/30 hover:shadow-[0_0_20px_rgba(239,68,68,0.15)] transition-all duration-300",
      outline:
        "border border-white/[0.08] bg-transparent text-gray-400 hover:border-gold/40 hover:text-gold hover:bg-gold/10 transition-all duration-300",
      secondary: "bg-white/[0.03] text-gray-300 hover:bg-white/[0.06] border border-white/[0.06] transition-all duration-300",
      ghost: "hover:bg-white/5 hover:text-white text-gray-400 transition-all duration-300",
      link: "text-gold underline-offset-4 hover:underline hover:text-gold-light transition-all duration-300",
    };

    const sizeClasses = {
      default: "h-10 px-4 py-2",
      sm: "h-9 rounded-md px-3",
      lg: "h-11 rounded-md px-8",
      icon: "h-10 w-10",
    };

    return (
      <button
        className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
        ref={ref}
        type={props.type ?? "button"}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
