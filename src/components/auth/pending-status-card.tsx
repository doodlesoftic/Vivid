"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Clock, LogOut, RefreshCw, XCircle } from "lucide-react";
import { checkMyStatusAction, logoutAction } from "@/app/actions/auth";
import { ArchFrame } from "@/components/shared/arch-frame";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";
import type { AccountStatus } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";

export function PendingStatusCard({
  userId,
  fullName,
  status,
  reason,
}: {
  userId: string;
  fullName: string;
  status: AccountStatus;
  reason: string | null;
}) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  // Instant redirect when admin approves the account (Realtime + lightweight 4s fallback)
  useEffect(() => {
    if (status !== "pending") return;

    let active = true;
    const goToPortal = () => {
      if (!active) return;
      router.push("/home");
      router.refresh();
    };

    const supabase = createClient();
    const channel = supabase
      .channel(`vivid-approval-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
          filter: `id=eq.${userId}`,
        },
        (payload) => {
          const next = payload.new as { status?: string };
          if (next.status === "approved") {
            goToPortal();
          } else if (next.status === "rejected" || next.status === "blocked") {
            router.refresh();
          }
        }
      )
      .subscribe();

    const intervalId = window.setInterval(async () => {
      const res = await checkMyStatusAction();
      if (!active) return;
      if (res.status === "approved" && res.redirectTo) {
        router.push(res.redirectTo);
        router.refresh();
      } else if (res.status && res.status !== "pending") {
        router.refresh();
      }
    }, 4000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      void supabase.removeChannel(channel);
    };
  }, [status, userId, router]);

  const handleCheck = async () => {
    setChecking(true);
    setNote(null);
    const res = await checkMyStatusAction();
    setChecking(false);
    if (res.redirectTo) {
      router.push(res.redirectTo);
      router.refresh();
      return;
    }
    setNote("Your request is still under process. Please wait for admin approval.");
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="mb-6">
        <BrandLogo />
      </div>
      <ArchFrame variant="surface" className="w-full max-w-md px-6 pt-12 pb-8 text-center sm:px-8">
        <div
          className={`mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full ${
            status === "pending"
              ? "bg-attention-bg text-attention-text"
              : "bg-error-tint text-error-text"
          }`}
        >
          {status === "pending" && <Clock className="h-7 w-7" aria-hidden="true" />}
          {status === "rejected" && <XCircle className="h-7 w-7" aria-hidden="true" />}
          {status === "blocked" && <Ban className="h-7 w-7" aria-hidden="true" />}
        </div>

        <h1 className="text-[26px] font-bold leading-tight text-ink">
          {status === "pending" && "Your request is under process"}
          {status === "rejected" && "Account rejected"}
          {status === "blocked" && "Account blocked"}
        </h1>

        <p className="mt-3 text-[15px] text-muted-text">
          {status === "pending" &&
            `Thanks for joining, ${fullName}. Your account is waiting for admin approval. The portal will open automatically as soon as you are approved.`}
          {status === "rejected" &&
            (reason || "Your registration was rejected by an administrator.")}
          {status === "blocked" &&
            (reason || "Your account has been blocked and cannot access Vivid.")}
        </p>

        {status === "pending" && (
          <p className="mt-3 text-[12px] font-medium text-aegean">
            Checking automatically for approval...
          </p>
        )}

        {note && (
          <p className="mt-3 rounded-[10px] bg-attention-bg px-3 py-2 text-[13px] font-medium text-attention-text">
            {note}
          </p>
        )}

        <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          {status === "pending" && (
            <Button variant="primary" onClick={handleCheck} isLoading={checking}>
              <RefreshCw aria-hidden="true" />
              Check status
            </Button>
          )}
          <form action={logoutAction}>
            <Button type="submit" variant="secondary" className="w-full sm:w-auto">
              <LogOut aria-hidden="true" />
              Log out
            </Button>
          </form>
        </div>
      </ArchFrame>
    </div>
  );
}
