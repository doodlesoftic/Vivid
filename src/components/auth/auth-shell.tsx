"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, LogOut, Sparkles } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { CharacterStage } from "@/components/auth/character-stage";
import { CustomCursor } from "@/components/auth/custom-cursor";
import { FeatureCards } from "@/components/auth/feature-cards";
import {
  AUTH_COLORS,
  deriveMood,
  type AuthFormSignals,
  type AuthMode,
} from "@/components/auth/poses";
import { SignInForm } from "@/components/auth/sign-in-form";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";
import type { PublicProfile } from "@/lib/auth";

const INITIAL_SIGNALS: AuthFormSignals = {
  focusedField: "none",
  isPasswordVisible: false,
  caretRatio: 0.5,
  confirmStatus: "idle",
  submissionState: "idle",
  isHoveringPanel: false,
};

export function AuthShell({
  initialMode,
  currentUser,
}: {
  initialMode: AuthMode;
  currentUser?: PublicProfile | null;
}) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [hoveredCard, setHoveredCard] = useState<number | null>(null);
  const [cycleIndex, setCycleIndex] = useState<number>(initialMode === "signin" ? 2 : 0);
  const [signals, setSignals] = useState<AuthFormSignals>(INITIAL_SIGNALS);

  const isTyping = signals.focusedField !== "none";

  // Auto-cycle lime highlight on Sign In every 4s (pauses on hover or typing)
  useEffect(() => {
    if (mode !== "signin" || hoveredCard !== null || isTyping) return;
    const id = window.setInterval(() => {
      setCycleIndex((prev) => (prev + 1) % 3);
    }, 4000);
    return () => window.clearInterval(id);
  }, [mode, hoveredCard, isTyping]);

  const updateSignals = useCallback((patch: Partial<AuthFormSignals>) => {
    setSignals((prev) => ({ ...prev, ...patch }));
  }, []);

  const mood = deriveMood(signals);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setSignals(INITIAL_SIGNALS);
    setHoveredCard(null);
    if (typeof window !== "undefined") {
      const targetUrl = next === "signup" ? "/register" : "/";
      window.history.pushState({}, "", targetUrl);
    }
  };

  const activeCardIndex =
    hoveredCard ??
    (mode === "signup" && signals.submissionState === "signup_success"
      ? 1
      : mode === "signin"
        ? cycleIndex
        : 0);
  const burstCoins = signals.submissionState === "signin_success";

  return (
    <div className="flex min-h-screen items-center justify-center bg-white px-4 py-6 sm:px-6 md:py-10">
      <CustomCursor />

      <section
        aria-label={mode === "signin" ? "Vivid Sign In" : "Vivid Sign Up"}
        onMouseEnter={() => updateSignals({ isHoveringPanel: true })}
        onMouseLeave={() => updateSignals({ isHoveringPanel: false })}
        style={{
          boxShadow: "0 20px 60px rgba(60, 154, 158, 0.2), 0 4px 16px rgba(20, 35, 38, 0.06)",
        }}
        className="w-full max-w-[1080px] overflow-hidden rounded-[24px] border border-[#C0DEDF] bg-white lg:min-h-[760px]"
      >
        {/* Mobile (<900px) compact character header */}
        <div
          className="relative flex flex-col items-center pt-5 lg:hidden"
          style={{ backgroundColor: AUTH_COLORS.teal }}
        >
          <div className="flex w-full items-center justify-between px-5 pb-1">
            <BrandLogo tone="light" compact />
            <span
              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold text-[#111718]"
              style={{ backgroundColor: AUTH_COLORS.lime }}
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Task &amp; Reward Portal
            </span>
          </div>
          <CharacterStage compact mood={mood} caretRatio={signals.caretRatio} />
        </div>

        {/* Desktop 58% Left Teal / 42% Right White split */}
        <div className="grid lg:min-h-[760px] lg:grid-cols-[58%_42%]">
          <div
            style={{ backgroundColor: AUTH_COLORS.teal }}
            className="hidden flex-col justify-between overflow-hidden px-10 pt-8 pb-7 text-white lg:flex"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <BrandLogo tone="light" className="[&_img]:h-16" />
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-bold text-[#142326]"
                  style={{ backgroundColor: AUTH_COLORS.peach }}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Task &amp; Reward Portal
                </span>
              </div>
              <div className="space-y-2">
                <h1 className="text-[38px] font-black leading-[1.06] tracking-[-0.03em] text-white">
                  Complete tasks. Earn coins.
                </h1>
                <p className="max-w-[440px] text-[15px] leading-relaxed text-white/90">
                  Finish simple verified tasks, submit proof, and collect coins straight into your
                  wallet.
                </p>
              </div>
            </div>

            <div className="flex flex-1 items-end justify-center py-4">
              <CharacterStage mood={mood} caretRatio={signals.caretRatio} />
            </div>

            <div className="pt-2">
              <FeatureCards
                mode={mode}
                activeIndex={activeCardIndex}
                onHoverChange={setHoveredCard}
                burstCoins={burstCoins}
              />
            </div>
          </div>

          <div className="flex flex-col justify-center bg-white p-7 sm:p-10 lg:p-11">
            <div className="mx-auto w-full max-w-[380px] space-y-5">
              {currentUser && (
                <div
                  className="space-y-2.5 rounded-[12px] border p-3.5 text-[13px]"
                  style={{
                    borderColor: AUTH_COLORS.teal,
                    backgroundColor: AUTH_COLORS.paleTeal,
                  }}
                >
                  <p className="text-[#111718]">
                    Signed in as <strong>{currentUser.fullName}</strong>.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="primary">
                      <Link
                        href={
                          currentUser.role === "admin"
                            ? "/admin"
                            : currentUser.status === "approved"
                              ? "/tasks"
                              : "/pending"
                        }
                      >
                        Open {currentUser.role === "admin" ? "Admin Portal" : "Dashboard"}
                        <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                    <form action={logoutAction}>
                      <Button type="submit" size="sm" variant="secondary">
                        <LogOut aria-hidden="true" />
                        Log out
                      </Button>
                    </form>
                  </div>
                </div>
              )}

              {mode === "signin" ? (
                <SignInForm
                  onSwitchToSignUp={() => switchMode("signup")}
                  onSignalsChange={updateSignals}
                />
              ) : (
                <SignUpForm
                  onSwitchToSignIn={() => switchMode("signin")}
                  onSignalsChange={updateSignals}
                />
              )}
            </div>
          </div>
        </div>

        {/* Mobile (<900px) cards swipe row at bottom */}
        <div
          className="px-5 pt-5 pb-5 lg:hidden"
          style={{ backgroundColor: AUTH_COLORS.teal }}
        >
          <FeatureCards
            mode={mode}
            activeIndex={activeCardIndex}
            onHoverChange={setHoveredCard}
            burstCoins={burstCoins}
            compact
          />
        </div>
      </section>
    </div>
  );
}
