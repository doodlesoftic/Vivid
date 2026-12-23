"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { registerUserAction } from "@/app/actions/auth";
import { AUTH_COLORS, type AuthFormSignals } from "@/components/auth/poses";
import { registerSchema, type RegisterInput } from "@/lib/schemas";
import { cn } from "@/lib/utils";

export function SignUpForm({
  onSwitchToSignIn,
  onSignalsChange,
}: {
  onSwitchToSignIn: () => void;
  onSignalsChange: (patch: Partial<AuthFormSignals>) => void;
}) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [approvalNotice, setApprovalNotice] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      phone: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const nameField = register("fullName");
  const phoneField = register("phone");
  const emailField = register("email");
  const passwordField = register("password");
  const confirmField = register("confirmPassword");

  const pwdValue = watch("password");
  const confirmValue = watch("confirmPassword");
  const confirmMatches =
    confirmValue.length > 0 && pwdValue.length > 0 && confirmValue === pwdValue;

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    onSignalsChange({ submissionState: "submitting" });
    const result = await registerUserAction(values);
    if (!result.success) {
      setServerError(result.error || "Unable to create account.");
      onSignalsChange({ submissionState: "error" });
      return;
    }
    setApprovalNotice(true);
    onSignalsChange({ submissionState: "signup_success" });
    if (result.redirectTo) {
      router.push(result.redirectTo);
      router.refresh();
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <p
          className="text-[12px] font-bold uppercase tracking-[0.09em]"
          style={{ color: AUTH_COLORS.deepTeal }}
        >
          Join Vivid
        </p>
        <h2
          className="text-[28px] font-black leading-tight tracking-[-0.025em]"
          style={{ color: AUTH_COLORS.ink }}
        >
          Create your account
        </h2>
      </div>

      {approvalNotice ? (
        <div
          role="status"
          className="space-y-3 rounded-[14px] border p-5"
          style={{
            borderColor: AUTH_COLORS.teal,
            backgroundColor: AUTH_COLORS.paleTeal,
          }}
        >
          <div className="flex items-center gap-2 font-bold text-[#111718]">
            <CheckCircle2 className="h-5 w-5 text-[#17717D]" aria-hidden="true" />
            <span>Your request is under process</span>
          </div>
          <p className="text-[14px] text-[#111718]/80">
            Your account is waiting for admin approval. As soon as an admin approves it, your
            portal will open automatically.
          </p>
          <button
            type="button"
            onClick={onSwitchToSignIn}
            style={{ color: AUTH_COLORS.deepTeal }}
            className="text-[14px] font-bold hover:underline"
          >
            Back to Sign in
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[10px] border px-3.5 py-2.5 text-[14px]"
              style={{
                borderColor: AUTH_COLORS.error,
                color: AUTH_COLORS.error,
                backgroundColor: "#FDF2EF",
              }}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="signup-name" className="block text-[14px] font-medium text-[#111718]">
              Full name
            </label>
            <input
              id="signup-name"
              placeholder="2 to 60 characters"
              className={cn(
                "h-11 w-full rounded-[10px] border bg-white px-3.5 text-[15px] text-[#111718] outline-none transition-colors focus:border-[#3C9A9E] focus:ring-2 focus:ring-[#C0DEDF]",
                errors.fullName ? "border-[#D9482B]" : "border-[#D6E3E5]"
              )}
              {...nameField}
              onFocus={() => onSignalsChange({ focusedField: "fullName", submissionState: "idle" })}
              onBlur={(e) => {
                void nameField.onBlur(e);
                onSignalsChange({ focusedField: "none" });
              }}
            />
            {errors.fullName && (
              <p role="alert" className="text-[12px]" style={{ color: AUTH_COLORS.error }}>
                {errors.fullName.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="signup-phone" className="block text-[14px] font-medium text-[#111718]">
              Phone number
            </label>
            <input
              id="signup-phone"
              type="tel"
              inputMode="numeric"
              placeholder="10-digit Indian mobile"
              className={cn(
                "h-11 w-full rounded-[10px] border bg-white px-3.5 text-[15px] text-[#111718] outline-none transition-colors focus:border-[#3C9A9E] focus:ring-2 focus:ring-[#C0DEDF]",
                errors.phone ? "border-[#D9482B]" : "border-[#D6E3E5]"
              )}
              {...phoneField}
              onFocus={() => onSignalsChange({ focusedField: "phone", submissionState: "idle" })}
              onBlur={(e) => {
                void phoneField.onBlur(e);
                onSignalsChange({ focusedField: "none" });
              }}
            />
            {errors.phone && (
              <p role="alert" className="text-[12px]" style={{ color: AUTH_COLORS.error }}>
                {errors.phone.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="signup-email" className="block text-[14px] font-medium text-[#111718]">
              Email address
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className={cn(
                "h-11 w-full rounded-[10px] border bg-white px-3.5 text-[15px] text-[#111718] outline-none transition-colors focus:border-[#3C9A9E] focus:ring-2 focus:ring-[#C0DEDF]",
                errors.email ? "border-[#D9482B]" : "border-[#D6E3E5]"
              )}
              {...emailField}
              onFocus={() => onSignalsChange({ focusedField: "email", submissionState: "idle" })}
              onBlur={(e) => {
                void emailField.onBlur(e);
                onSignalsChange({ focusedField: "none" });
              }}
              onChange={(e) => {
                void emailField.onChange(e);
                onSignalsChange({ caretRatio: Math.min(1, e.target.value.length / 28) });
              }}
            />
            {errors.email && (
              <p role="alert" className="text-[12px]" style={{ color: AUTH_COLORS.error }}>
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="signup-password"
                className="block text-[14px] font-medium text-[#111718]"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="8+ chars"
                  className={cn(
                    "h-11 w-full rounded-[10px] border bg-white px-3 pr-10 text-[14px] text-[#111718] outline-none transition-colors focus:border-[#3C9A9E] focus:ring-2 focus:ring-[#C0DEDF]",
                    errors.password ? "border-[#D9482B]" : "border-[#D6E3E5]"
                  )}
                  {...passwordField}
                  onFocus={() =>
                    onSignalsChange({ focusedField: "password", submissionState: "idle" })
                  }
                  onBlur={(e) => {
                    void passwordField.onBlur(e);
                    onSignalsChange({ focusedField: "none" });
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = !showPassword;
                    setShowPassword(next);
                    onSignalsChange({ isPasswordVisible: next });
                  }}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-1.5 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[6px] text-[#526469] hover:bg-[#E9F7F8]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p role="alert" className="text-[12px]" style={{ color: AUTH_COLORS.error }}>
                  {errors.password.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label
                htmlFor="signup-confirm"
                className="flex items-center justify-between text-[14px] font-medium text-[#111718]"
              >
                <span>Confirm password</span>
                {confirmMatches && (
                  <CheckCircle2
                    className="h-4 w-4 text-[#17717D]"
                    aria-label="Passwords match"
                  />
                )}
              </label>
              <input
                id="signup-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Repeat password"
                className={cn(
                  "h-11 w-full rounded-[10px] border bg-white px-3 text-[14px] text-[#111718] outline-none transition-colors focus:border-[#3C9A9E] focus:ring-2 focus:ring-[#C0DEDF]",
                  errors.confirmPassword ? "border-[#D9482B]" : "border-[#D6E3E5]"
                )}
                {...confirmField}
                onFocus={() =>
                  onSignalsChange({ focusedField: "confirmPassword", submissionState: "idle" })
                }
                onBlur={(e) => {
                  void confirmField.onBlur(e);
                  const val = e.target.value;
                  onSignalsChange({
                    focusedField: "none",
                    confirmStatus:
                      val.length === 0 ? "idle" : val === pwdValue ? "match" : "mismatch",
                  });
                }}
                onChange={(e) => {
                  void confirmField.onChange(e);
                  const val = e.target.value;
                  onSignalsChange({
                    confirmStatus:
                      val.length === 0 ? "idle" : val === pwdValue ? "match" : "idle",
                  });
                }}
              />
              {errors.confirmPassword && (
                <p role="alert" className="text-[12px]" style={{ color: AUTH_COLORS.error }}>
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              style={{ backgroundColor: AUTH_COLORS.lime }}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-[10px] text-[15px] font-bold text-white shadow-sm transition-all duration-150 hover:opacity-95 active:scale-[0.99] disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Create account
            </button>
          </div>

          <p className="pt-1 text-center text-[14px] text-[#526469]">
            Already have an account?{" "}
            <button
              type="button"
              onClick={onSwitchToSignIn}
              style={{ color: AUTH_COLORS.deepTeal }}
              className="font-bold hover:underline"
            >
              Sign in
            </button>
          </p>
        </form>
      )}
    </div>
  );
}
