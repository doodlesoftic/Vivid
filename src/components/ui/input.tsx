import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, hasError = false, ...props }, ref) => {
    return (
      <input
        type={type}
        aria-invalid={hasError || props["aria-invalid"]}
        className={cn(
          "flex h-11 w-full rounded-[10px] border bg-surface px-3.5 py-2 text-[15px] text-ink transition-colors duration-150 file:border-0 file:bg-transparent file:text-[14px] file:font-medium placeholder:text-muted-text focus-visible:border-aegean focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-aegean/30 disabled:cursor-not-allowed disabled:bg-linen-subtle/60 disabled:opacity-70",
          hasError
            ? "border-scarlet focus-visible:border-scarlet focus-visible:outline-scarlet/30"
            : "border-border-subtle",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
