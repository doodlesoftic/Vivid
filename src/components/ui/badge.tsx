import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium whitespace-nowrap [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        neutral: "bg-linen-subtle text-ink",
        primary: "bg-attention-bg text-attention-text border border-attention-text/25 font-semibold",
        solidPrimary: "bg-aegean text-white font-bold",
        accent: "bg-scarlet text-white font-bold",
        error: "bg-error-tint text-error-text border border-error-text/25 font-semibold",
        success: "bg-success-tint text-success border border-success/25 font-semibold",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
