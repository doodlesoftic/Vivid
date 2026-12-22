import { cn } from "@/lib/utils";

interface ArchFrameProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  variant?: "surface" | "aegean" | "linen";
}

export function ArchFrame({
  children,
  variant = "linen",
  className,
  ...props
}: ArchFrameProps) {
  return (
    <div
      className={cn(
        "vivid-arch border border-border-subtle px-6 pt-8 pb-6",
        variant === "surface" && "bg-surface shadow-soft",
        variant === "aegean" && "border-transparent bg-aegean text-linen",
        variant === "linen" && "bg-linen-subtle/70",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
