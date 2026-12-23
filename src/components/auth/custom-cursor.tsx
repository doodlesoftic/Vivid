"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { AUTH_COLORS } from "@/components/auth/poses";

export function CustomCursor() {
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const isFinePointer = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!isFinePointer || reduced) return;

    const frame = requestAnimationFrame(() => setEnabled(true));

    const onMove = (e: PointerEvent) => {
      const el = cursorRef.current;
      if (!el) return;
      const target = e.target as HTMLElement | null;
      const isText =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      gsap.set(el, {
        x: e.clientX,
        y: e.clientY,
        opacity: isText ? 0 : 1,
      });
    };

    const onDown = () => {
      if (!cursorRef.current) return;
      gsap.to(cursorRef.current, { scale: 0.78, duration: 0.12, ease: "power2.out" });
    };

    const onUp = () => {
      if (!cursorRef.current) return;
      gsap.to(cursorRef.current, { scale: 1, duration: 0.18, ease: "power2.out" });
    };

    const onLeave = () => {
      if (!cursorRef.current) return;
      gsap.to(cursorRef.current, { opacity: 0, duration: 0.15 });
    };

    document.body.style.cursor = "none";
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    document.addEventListener("pointerleave", onLeave);

    return () => {
      cancelAnimationFrame(frame);
      document.body.style.cursor = "";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      ref={cursorRef}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[100] -translate-x-0.5 -translate-y-0.5 opacity-0"
      style={{ willChange: "transform" }}
    >
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
        <path
          d="M4 3L23 13.2L14.2 15.6L10.8 24.5L4 3Z"
          fill={AUTH_COLORS.ink}
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
