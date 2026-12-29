import * as React from "react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  // No aria-label from the placeholder: it overrode the associated <label> (screen readers
  // announced "Ex: Motor Principal" instead of "Componente"). Browsers already fall back to
  // the placeholder for the accessible name when an input has no label.
  ({ className, type, placeholder, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 w-full rounded-lg border border-input bg-background px-3.5 py-2 text-base ring-offset-background transition-all duration-200",
          "file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
          "placeholder:text-muted-foreground/60",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary",
          "hover:border-primary/40",
          "disabled:cursor-not-allowed disabled:opacity-50",
          "md:text-sm min-h-[44px]",
          className,
        )}
        placeholder={placeholder}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
