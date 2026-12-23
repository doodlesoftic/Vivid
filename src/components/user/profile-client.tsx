"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, Mail, Phone, User, Wallet } from "lucide-react";
import { toast } from "sonner";
import { changePasswordAction, updateUpiIdAction } from "@/app/actions/auth";
import { PageHeader } from "@/components/shared/page-header";
import { AccountStatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PublicProfile } from "@/lib/auth";
import { formatDate } from "@/lib/utils";

export function ProfileClient({ user }: { user: PublicProfile }) {
  const router = useRouter();
  const [upiId, setUpiId] = useState(user.upiId || "");
  const [savingUpi, setSavingUpi] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSaveUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUpi(true);
    const res = await updateUpiIdAction(upiId);
    setSavingUpi(false);
    if (!res.success) {
      toast.error(res.error || "Could not save UPI ID.");
      return;
    }
    toast.success("UPI ID saved");
    router.refresh();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    setSaving(true);
    const res = await changePasswordAction({ newPassword, confirmPassword });
    setSaving(false);
    if (!res.success) {
      toast.error(res.error || "Could not update password.");
      return;
    }
    toast.success("Password updated successfully.");
    setNewPassword("");
    setConfirmPassword("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile"
        description="View your account details and manage your password."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-[18px]">Account details</CardTitle>
            <CardDescription>
              Email is read-only. Contact support if you need to update your contact details.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-[14px]">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <span className="inline-flex items-center gap-2 text-muted-text">
                <User className="h-4 w-4" aria-hidden="true" />
                Full name
              </span>
              <span className="font-semibold text-ink">{user.fullName}</span>
            </div>
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <span className="inline-flex items-center gap-2 text-muted-text">
                <Phone className="h-4 w-4" aria-hidden="true" />
                Phone
              </span>
              <span className="font-medium text-ink tabular-nums">{user.phone || "—"}</span>
            </div>
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <span className="inline-flex items-center gap-2 text-muted-text">
                <Mail className="h-4 w-4" aria-hidden="true" />
                Email
              </span>
              <span className="truncate font-medium text-ink">{user.email}</span>
            </div>
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <span className="text-muted-text">Status</span>
              <AccountStatusBadge status={user.status} />
            </div>
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <span className="inline-flex items-center gap-2 text-muted-text">
                <Wallet className="h-4 w-4" aria-hidden="true" />
                UPI ID
              </span>
              <span className="font-semibold text-ink">{user.upiId || "Not added yet"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-text">Member since</span>
              <span className="font-medium text-ink">{formatDate(user.createdAt)}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2 text-[18px]">
              <Wallet className="h-4 w-4 text-aegean" aria-hidden="true" />
              UPI ID for payouts
            </CardTitle>
            <CardDescription>
              Add your UPI ID so the admin can pay you after your task is completed.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveUpi} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="profile-upi">UPI ID</Label>
                <Input
                  id="profile-upi"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="e.g. name@okicici or 9876543210@ybl"
                />
              </div>
              <Button type="submit" variant="primary" isLoading={savingUpi} className="min-h-[44px] w-full sm:w-auto">
                Save UPI ID
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2 text-[18px]">
              <KeyRound className="h-4 w-4 text-aegean" aria-hidden="true" />
              Change password
            </CardTitle>
            <CardDescription>
              Use at least 8 characters for a strong password.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="new-password">New password</Label>
                <div className="relative">
                  <Input
                    id="new-password"
                    type={showPwd ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="pr-11"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((p) => !p)}
                    aria-label={showPwd ? "Hide password" : "Show password"}
                    className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[8px] text-muted-text hover:bg-background"
                  >
                    {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm-new-password">Confirm new password</Label>
                <Input
                  id="confirm-new-password"
                  type={showPwd ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  required
                />
              </div>

              <Button type="submit" variant="cta" isLoading={saving} className="min-h-[44px] w-full sm:w-auto">
                Update password
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
