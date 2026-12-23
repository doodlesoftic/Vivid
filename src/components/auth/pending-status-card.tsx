"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Clock, LogOut, RefreshCw, XCircle } from "lucide-react";
import { checkMyStatusAction, logoutAction } from "@/app/actions/auth";
import { ArchFrame } from "@/components/shared/arch-frame";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";
import type { AccountStatus } from "@/lib/constants";

export function PendingStatusCard({
  fullName,
  status,
  reason,
}: {
  fullName: string;
  status: AccountStatus;
  reason: string | null;
}) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState<string | null>(null);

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
    setNote("Your account is still awaiting admin approval.");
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
              ? "bg-aegean-tint text-aegean-dark"
              : "bg-lime-tint text-ink"
          }`}
        >
          {status === "pending" && <Clock className="h-7 w-7" aria-hidden="true" />}
          {status === "rejected" && <XCircle className="h-7 w-7" aria-hidden="true" />}
          {status === "blocked" && <Ban className="h-7 w-7" aria-hidden="true" />}
        </div>

        <h1 className="type-page-title">
          {status === "pending" && "Approval pending"}
          {status === "rejected" && "Account rejected"}
          {status === "blocked" && "Account blocked"}
        </h1>

        <p className="mt-3 text-[15px] text-muted-text">
          {status === "pending" &&
            `Thanks for registering, ${fullName}. An admin will review and approve your account shortly.`}
          {status === "rejected" &&
            (reason || "Your registration was rejected by an administrator.")}
          {status === "blocked" &&
            (reason || "Your account has been blocked and cannot access Vivid.")}
        </p>

        {note && (
          <p className="mt-3 rounded-[10px] bg-aegean-tint px-3 py-2 text-[13px] font-semibold text-aegean-dark">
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
