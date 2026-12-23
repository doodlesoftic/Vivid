"use client";

import { useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { CheckCircle2, Copy, Eye, EyeOff, KeyRound, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

function generateStrongPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "@#$%&*!";
  const all = upper + lower + digits + symbols;

  const chars = [
    upper[Math.floor(Math.random() * upper.length)],
    lower[Math.floor(Math.random() * lower.length)],
    digits[Math.floor(Math.random() * digits.length)],
    symbols[Math.floor(Math.random() * symbols.length)],
  ];
  for (let i = 0; i < 8; i++) {
    chars.push(all[Math.floor(Math.random() * all.length)]);
  }
  return chars.sort(() => Math.random() - 0.5).join("");
}

interface FieldErrors {
  fullName?: string;
  phone?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  status?: string;
  form?: string;
}

export function AddUserDrawer({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => Promise<void> | void;
}) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [status, setStatus] = useState<"approved" | "pending" | "draft" | "blocked">(
    "approved"
  );
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  // Shown once immediately after creation
  const [createdCreds, setCreatedCreds] = useState<{
    fullName: string;
    email: string;
    password: string;
    status: string;
  } | null>(null);

  const isDirty =
    !createdCreds &&
    (fullName !== "" ||
      phone !== "" ||
      email !== "" ||
      password !== "" ||
      confirmPassword !== "");

  const resetForm = () => {
    setFullName("");
    setPhone("");
    setEmail("");
    setPassword("");
    setConfirmPassword("");
    setStatus("approved");
    setShowPassword(false);
    setErrors({});
    setCreatedCreds(null);
  };

  const requestClose = () => {
    if (saving) return;
    if (isDirty) {
      const ok = window.confirm("You have unsaved changes. Discard and close?");
      if (!ok) return;
    }
    resetForm();
    onOpenChange(false);
  };

  const handleGenerate = () => {
    const next = generateStrongPassword();
    setPassword(next);
    setConfirmPassword(next);
    setShowPassword(true);
    setErrors((prev) => ({ ...prev, password: undefined, confirmPassword: undefined }));
  };

  const handleCopyCredentials = async () => {
    if (!createdCreds) return;
    const text = `Vivid Login Details\nName: ${createdCreds.fullName}\nEmail: ${createdCreds.email}\nPassword: ${createdCreds.password}`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Login details copied");
    } catch {
      toast.error("Could not copy automatically. Please copy manually.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const nextErrors: FieldErrors = {};
    if (fullName.trim().length < 2 || fullName.trim().length > 60) {
      nextErrors.fullName = "Full name must be between 2 and 60 characters.";
    }
    if (!/^[6-9]\d{9}$/.test(phone.trim())) {
      nextErrors.phone = "Enter a valid 10-digit Indian mobile number.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim().toLowerCase())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (password.length < 8) {
      nextErrors.password = "Password must be at least 8 characters.";
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        setErrors({ form: "Your admin session expired. Please sign in again." });
        return;
      }

      const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/admin-create-user`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim().toLowerCase(),
          password,
          status,
        }),
      });

      const body = (await res.json()) as {
        success?: boolean;
        error?: string;
        field?: keyof FieldErrors;
      };

      if (!res.ok || !body.success) {
        if (body.field) {
          setErrors({ [body.field]: body.error || "Invalid value." });
        } else {
          setErrors({ form: body.error || "Could not create user." });
        }
        toast.error(body.error || "Could not create user.");
        return;
      }

      setCreatedCreds({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        status,
      });
      toast.success("User created");
      await onCreated();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not create user.";
      setErrors({ form: msg });
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) requestClose();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/40" />
        <DialogPrimitive.Content
          onInteractOutside={(e) => {
            if (isDirty || saving) e.preventDefault();
          }}
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[460px] flex-col bg-surface text-ink shadow-lifted focus:outline-none"
        >
          <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4">
            <div>
              <DialogPrimitive.Title className="text-[18px] font-bold text-ink">
                Add user
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-[13px] text-muted-text">
                Create a user login linked directly to Supabase Auth &amp; database.
              </DialogPrimitive.Description>
            </div>
            <button
              type="button"
              onClick={requestClose}
              aria-label="Close drawer"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-muted-text hover:bg-background hover:text-ink"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {createdCreds ? (
            <div className="flex flex-1 flex-col justify-between p-5">
              <div className="space-y-4">
                <div className="flex items-start gap-3 rounded-[12px] border border-success/25 bg-success-tint p-4">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
                  <div>
                    <p className="text-[15px] font-bold text-ink">User created</p>
                    <p className="mt-0.5 text-[13px] text-muted-text">
                      Save these login details now — the password is shown only once and is never
                      stored in plain text.
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5 rounded-[12px] border border-border-subtle bg-background p-4 text-[14px]">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-text">Name</span>
                    <span className="font-semibold text-ink">{createdCreds.fullName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-text">Email</span>
                    <span className="truncate font-semibold text-ink">{createdCreds.email}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-text">Password</span>
                    <span className="font-mono font-semibold text-ink">{createdCreds.password}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-text">Status</span>
                    <span className="font-semibold capitalize text-ink">
                      {createdCreds.status === "approved"
                        ? "Active"
                        : createdCreds.status === "pending"
                          ? "In progress"
                          : createdCreds.status}
                    </span>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void handleCopyCredentials()}
                  className="min-h-[44px] w-full"
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copy login details
                </Button>
              </div>

              <div className="flex gap-2.5 border-t border-border-subtle pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={resetForm}
                  className="min-h-[44px] flex-1"
                >
                  Add another
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => {
                    resetForm();
                    onOpenChange(false);
                  }}
                  className="min-h-[44px] flex-1"
                >
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden" noValidate>
              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                {errors.form && (
                  <p
                    role="alert"
                    className="rounded-[10px] border border-error-text/25 bg-error-tint px-3.5 py-2.5 text-[13px] text-error-text"
                  >
                    {errors.form}
                  </p>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="au-name">Full name</Label>
                  <Input
                    id="au-name"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      setErrors((p) => ({ ...p, fullName: undefined }));
                    }}
                    placeholder="e.g. Priya Sharma"
                  />
                  {errors.fullName && (
                    <p role="alert" className="text-[12px] text-error-text">
                      {errors.fullName}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="au-phone">Phone number</Label>
                  <Input
                    id="au-phone"
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                      setErrors((p) => ({ ...p, phone: undefined }));
                    }}
                    placeholder="10-digit Indian mobile"
                  />
                  {errors.phone && (
                    <p role="alert" className="text-[12px] text-error-text">
                      {errors.phone}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="au-email">Email address</Label>
                  <Input
                    id="au-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setErrors((p) => ({ ...p, email: undefined }));
                    }}
                    placeholder="user@example.com"
                  />
                  {errors.email && (
                    <p role="alert" className="text-[12px] text-error-text">
                      {errors.email}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="au-password">Password</Label>
                    <button
                      type="button"
                      onClick={handleGenerate}
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-aegean hover:underline"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      Generate password
                    </button>
                  </div>
                  <div className="relative">
                    <Input
                      id="au-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setErrors((p) => ({ ...p, password: undefined }));
                      }}
                      placeholder="Minimum 8 characters"
                      className="pr-11"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[8px] text-muted-text hover:bg-background"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.password && (
                    <p role="alert" className="text-[12px] text-error-text">
                      {errors.password}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="au-confirm">Confirm password</Label>
                  <Input
                    id="au-confirm"
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setErrors((p) => ({ ...p, confirmPassword: undefined }));
                    }}
                    placeholder="Re-enter password"
                  />
                  {errors.confirmPassword && (
                    <p role="alert" className="text-[12px] text-error-text">
                      {errors.confirmPassword}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="au-status">Account status</Label>
                  <select
                    id="au-status"
                    value={status}
                    onChange={(e) =>
                      setStatus(
                        e.target.value as "approved" | "pending" | "draft" | "blocked"
                      )
                    }
                    className="h-11 w-full rounded-[10px] border border-border-subtle bg-surface px-3.5 text-[14px] text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                  >
                    <option value="approved">Active (can log in immediately)</option>
                    <option value="pending">In progress (awaiting approval)</option>
                    <option value="draft">Draft (saved, cannot log in yet)</option>
                    <option value="blocked">Blocked (cannot log in)</option>
                  </select>
                </div>

                <div className="flex items-start gap-2 rounded-[10px] border border-border-subtle bg-background p-3 text-[12px] text-muted-text">
                  <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-aegean" aria-hidden="true" />
                  <span>
                    New accounts always start with the <strong>user</strong> role and{" "}
                    <strong>0 coins</strong>. Password is never saved in plain text.
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-border-subtle bg-background px-5 py-4">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={saving}
                  onClick={requestClose}
                  className="min-h-[44px]"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="cta"
                  disabled={saving}
                  isLoading={saving}
                  className="min-h-[44px]"
                >
                  Create user
                </Button>
              </div>
            </form>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
