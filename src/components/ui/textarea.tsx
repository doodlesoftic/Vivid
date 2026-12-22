import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, hasError = false, ...props }, ref) => {
    return (
      <textarea
        aria-invalid={hasError || props["aria-invalid"]}
        className={cn(
          "flex min-h-[104px] w-full rounded-[10px] border bg-surface px-3.5 py-2.5 text-[15px] text-ink transition-colors duration-150 placeholder:text-muted-text focus-visible:border-aegean focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-aegean/30 disabled:cursor-not-allowed disabled:bg-linen-subtle/60 disabled:opacity-70",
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
Textarea.displayName = "Textarea";

export { Textarea };
