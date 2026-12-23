"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import { toast } from "sonner";
import { requestPasswordResetAction } from "@/app/actions/auth";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    const res = await requestPasswordResetAction(email);
    setSending(false);
    if (!res.success) {
      toast.error(res.error || "Could not send reset link.");
      return;
    }
    setSent(true);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-[440px] space-y-6 p-7 sm:p-8">
        <BrandLogo tone="dark" compact />

        {sent ? (
          <div className="space-y-4">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-success-tint text-success">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-[24px] font-bold text-ink">Check your email</h1>
            <p className="text-[14px] text-muted-text">
              If an account exists for <strong>{email}</strong>, we&apos;ve sent a password reset
              link.
            </p>
            <Button asChild variant="primary" className="min-h-[44px] w-full">
              <Link href="/">Back to sign in</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-1.5">
              <h1 className="text-[24px] font-bold text-ink">Forgot password?</h1>
              <p className="text-[14px] text-muted-text">
                Enter your email address and we&apos;ll send you a link to reset your password.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="reset-email">Email address</Label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-text"
                    aria-hidden="true"
                  />
                  <Input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="h-11 pl-10"
                  />
                </div>
              </div>

              <Button type="submit" variant="cta" isLoading={sending} className="min-h-[44px] w-full">
                Send reset link
              </Button>
            </form>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-aegean hover:underline"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to sign in
            </Link>
          </>
        )}
      </Card>
    </div>
  );
}
