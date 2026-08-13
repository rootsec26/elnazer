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
      default: "bg-gradient-to-r from-indigo-500 to-purple-600 text-white hover:from-indigo-600 hover:to-purple-700 shadow-md shadow-purple-100 transition-all duration-300 font-semibold",
      destructive:
        "bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 transition-all duration-300",
      outline:
        "border border-slate-200 bg-white text-slate-600 hover:border-purple-300 hover:text-purple-600 hover:bg-purple-50 transition-all duration-300",
      secondary: "bg-slate-100 text-slate-600 hover:bg-slate-200 transition-all duration-300",
      ghost: "hover:bg-slate-100 text-slate-500 transition-all duration-300",
      link: "text-purple-600 underline-offset-4 hover:underline hover:text-purple-700 transition-all duration-300",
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
