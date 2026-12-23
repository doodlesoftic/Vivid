"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  CheckCircle2,
  ClipboardList,
  Coins,
  Send,
  UserCheck,
  Wallet,
} from "lucide-react";

const CYCLE_MS = 2400; // each step ~2.4s -> 7.2s total loop

const STEPS = [
  { label: "Task assigned", sub: "Admin posts a new task" },
  { label: "Accept & complete", sub: "User submits proof" },
  { label: "Coins earned", sub: "Reward added to wallet" },
];

export function TaskFlowStage({ compact = false }: { compact?: boolean }) {
  const prefersReduced = useReducedMotion();
  const [step, setStep] = useState<number>(0);

  useEffect(() => {
    if (prefersReduced) return;
    const id = window.setInterval(() => {
      setStep((prev) => (prev + 1) % 3);
    }, CYCLE_MS);
    return () => window.clearInterval(id);
  }, [prefersReduced]);

  const activeStep = prefersReduced ? 2 : step;
  const walletBalance = activeStep === 2 ? 150 : 125;

  return (
    <div
      aria-hidden="true"
      className={
        compact
          ? "w-full max-w-[360px] px-4 py-4"
          : "relative flex w-full max-w-[490px] flex-col items-center justify-center gap-5"
      }
    >
      {/* Main animated visual stage */}
      <div className="relative w-full rounded-[18px] border border-white/20 bg-white/10 p-4 backdrop-blur-sm sm:p-5">
        {/* Progress bar across top */}
        <div className="mb-4 flex items-center gap-2">
          {STEPS.map((s, idx) => (
            <div
              key={s.label}
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20"
            >
              <motion.div
                className="h-full rounded-full bg-[#F4BE6B]"
                initial={false}
                animate={{
                  width: idx < activeStep ? "100%" : idx === activeStep ? "100%" : "0%",
                  opacity: idx <= activeStep ? 1 : 0.4,
                }}
                transition={{ duration: prefersReduced ? 0 : 0.65, ease: "easeOut" }}
              />
            </div>
          ))}
        </div>

        {/* 3-node workflow graphic */}
        <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-2">
          {/* Node 1: Admin assigns task */}
          <motion.div
            animate={{
              scale: activeStep === 0 ? 1.04 : 0.96,
              opacity: activeStep >= 0 ? 1 : 0.65,
            }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="flex flex-col items-center gap-2 rounded-[14px] bg-white p-3 text-center text-[#152022] shadow-sm"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#EBF3F3] text-[#2F7378]">
              <ClipboardList className="h-4.5 w-4.5" />
            </span>
            <div className="space-y-0.5">
              <p className="text-[11px] font-bold leading-tight">Assign</p>
              <span className="inline-block rounded-full bg-[#FFF4E0] px-2 py-0.5 text-[10px] font-bold text-[#B85208]">
                +25 coins
              </span>
            </div>
          </motion.div>

          {/* Connector 1 */}
          <div className="relative h-1 w-4 overflow-hidden rounded-full bg-white/25 sm:w-6">
            <motion.div
              className="h-full rounded-full bg-[#F4BE6B]"
              animate={{ x: activeStep >= 1 ? "0%" : "-100%" }}
              transition={{ duration: 0.45, ease: "easeOut" }}
            />
          </div>

          {/* Node 2: User accepts & completes */}
          <motion.div
            animate={{
              scale: activeStep === 1 ? 1.04 : 0.96,
              opacity: activeStep >= 1 ? 1 : 0.65,
            }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="relative flex flex-col items-center gap-2 rounded-[14px] bg-white p-3 text-center text-[#152022] shadow-sm"
          >
            <span
              className={`inline-flex h-9 w-9 items-center justify-center rounded-[10px] transition-colors ${
                activeStep >= 1
                  ? "bg-[#E8F5EE] text-[#1E7A4C]"
                  : "bg-[#EBF3F3] text-[#52656A]"
              }`}
            >
              {activeStep >= 1 ? (
                <UserCheck className="h-4.5 w-4.5" />
              ) : (
                <Send className="h-4.5 w-4.5" />
              )}
            </span>
            <div className="space-y-0.5">
              <p className="text-[11px] font-bold leading-tight">Accept</p>
              <span
                className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  activeStep >= 1
                    ? "bg-[#E8F5EE] text-[#1E7A4C]"
                    : "bg-[#F6F8F8] text-[#52656A]"
                }`}
              >
                {activeStep >= 1 ? "Done" : "Waiting"}
              </span>
            </div>
          </motion.div>

          {/* Connector 2 */}
          <div className="relative h-1 w-4 overflow-hidden rounded-full bg-white/25 sm:w-6">
            <motion.div
              className="h-full rounded-full bg-[#F4BE6B]"
              animate={{ x: activeStep === 2 ? "0%" : "-100%" }}
              transition={{ duration: 0.45, ease: "easeOut" }}
            />
          </div>

          {/* Node 3: Coins earned */}
          <motion.div
            animate={{
              scale: activeStep === 2 ? 1.05 : 0.96,
              opacity: activeStep === 2 ? 1 : 0.72,
            }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="relative flex flex-col items-center gap-2 rounded-[14px] bg-white p-3 text-center text-[#152022] shadow-sm"
          >
            {/* Floating coin burst on Step 2 */}
            {!prefersReduced && (
              <AnimatePresence>
                {activeStep === 2 && (
                  <motion.span
                    key="coin-pop"
                    initial={{ opacity: 0, y: 8, x: -34, scale: 0.7 }}
                    animate={{ opacity: [0, 1, 1, 0], y: -26, x: 0, scale: 1.05 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.95, ease: "easeOut" }}
                    className="pointer-events-none absolute -top-2 inline-flex items-center gap-0.5 rounded-full bg-[#F4790D] px-2 py-0.5 text-[10px] font-bold text-white shadow-md"
                  >
                    <Coins className="h-3 w-3" />
                    +25
                  </motion.span>
                )}
              </AnimatePresence>
            )}

            <span
              className={`inline-flex h-9 w-9 items-center justify-center rounded-[10px] transition-colors ${
                activeStep === 2
                  ? "bg-[#F4790D] text-white"
                  : "bg-[#FFF4E0] text-[#B85208]"
              }`}
            >
              <Wallet className="h-4.5 w-4.5" />
            </span>
            <div className="space-y-0.5">
              <p className="text-[11px] font-bold leading-tight">Wallet</p>
              <motion.span
                key={walletBalance}
                initial={{ scale: 1.18 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.35 }}
                className="inline-block rounded-full bg-[#EBF3F3] px-2 py-0.5 text-[10px] font-bold text-[#2F7378] tabular-nums"
              >
                {walletBalance} coins
              </motion.span>
            </div>
          </motion.div>
        </div>

        {/* Dynamic live preview card underneath (hidden on compact mobile) */}
        {!compact && (
          <div className="mt-4 min-h-[78px] overflow-hidden rounded-[12px] bg-white p-3.5 text-[#152022] shadow-sm">
            <AnimatePresence mode="wait">
              {activeStep === 0 && (
                <motion.div
                  key="card-assign"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#EBF3F3] text-[#2F7378]">
                      <ClipboardList className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold">
                        New task assigned by admin
                      </p>
                      <p className="truncate text-[12px] text-[#52656A]">
                        Comment on post &amp; share proof · 25 coins
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#FFF4E0] px-2.5 py-1 text-[11px] font-bold text-[#8A5A00]">
                    New
                  </span>
                </motion.div>
              )}

              {activeStep === 1 && (
                <motion.div
                  key="card-accept"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#E8F5EE] text-[#1E7A4C]">
                      <CheckCircle2 className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold">
                        Task accepted &amp; completed
                      </p>
                      <p className="truncate text-[12px] text-[#52656A]">
                        Proof submitted for admin verification
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#E8F5EE] px-2.5 py-1 text-[11px] font-bold text-[#1E7A4C]">
                    Sent
                  </span>
                </motion.div>
              )}

              {activeStep === 2 && (
                <motion.div
                  key="card-earn"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#F4790D] text-white">
                      <Coins className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold">
                        Proof approved · Coins added!
                      </p>
                      <p className="truncate text-[12px] text-[#52656A]">
                        Wallet balance updated from 125 → 150 coins
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#F4790D] px-2.5 py-1 text-[11px] font-bold text-white tabular-nums">
                    +25
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Subtle step label caption on desktop */}
      {!compact && (
        <div className="flex items-center gap-2 text-[12px] font-medium text-white/90">
          <span className="inline-block h-2 w-2 rounded-full bg-[#F4BE6B]" />
          <span>
            {STEPS[activeStep].label}: {STEPS[activeStep].sub}
          </span>
        </div>
      )}
    </div>
  );
}
