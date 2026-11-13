import React from "react";

interface SeparatorProps extends React.HTMLAttributes<HTMLDivElement> {
  orientation?: "horizontal" | "vertical";
}

export const Separator = React.forwardRef<HTMLDivElement, SeparatorProps>(
  ({ className = "", orientation = "horizontal", ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={`${
          orientation === "horizontal" 
            ? "h-px w-full" 
            : "w-px h-full"
        } bg-gray-700 dark:bg-white/10 ${className}`}
        {...props}
      />
    );
  }
);

Separator.displayName = "Separator";
