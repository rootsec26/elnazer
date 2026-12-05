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
      default: "bg-primary text-primary-foreground hover:bg-primary-hover shadow-md transition-all duration-300 font-semibold",
      destructive:
        "bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-500/15 border border-red-200 dark:border-red-500/30 transition-all duration-300 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/30 dark:hover:bg-red-500/20",
      outline:
        "border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-primary hover:bg-primary-soft dark:hover:bg-primary/10 transition-all duration-300",
      secondary: "bg-muted text-muted-foreground hover:bg-surface-2 dark:hover:bg-white/10 transition-all duration-300",
      ghost: "hover:bg-muted text-muted-foreground dark:hover:bg-white/5 transition-all duration-300",
      link: "text-primary underline-offset-4 hover:underline hover:text-primary-hover transition-all duration-300",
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
