"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { loginUserAction } from "@/app/actions/auth";
import { AUTH_COLORS, type AuthFormSignals } from "@/components/auth/poses";
import { loginSchema, type LoginInput } from "@/lib/schemas";
import { cn } from "@/lib/utils";

export function SignInForm({
  onSwitchToSignUp,
  onSignalsChange,
}: {
  onSwitchToSignUp: () => void;
  onSignalsChange: (patch: Partial<AuthFormSignals>) => void;
}) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const emailField = register("email");
  const passwordField = register("password");

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    onSignalsChange({ submissionState: "submitting" });
    const result = await loginUserAction(values);
    if (!result.success) {
      setServerError(result.error || "Invalid email or password.");
      onSignalsChange({ submissionState: "error" });
      return;
    }
    if (result.redirectTo === "/pending") {
      onSignalsChange({ submissionState: "pending" });
    } else {
      onSignalsChange({ submissionState: "signin_success" });
    }
    setTimeout(() => {
      router.push(result.redirectTo || "/tasks");
      router.refresh();
    }, 320);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <p
          className="text-[12px] font-bold uppercase tracking-[0.09em]"
          style={{ color: AUTH_COLORS.deepTeal }}
        >
          Welcome back
        </p>
        <h2
          className="text-[28px] font-black leading-tight tracking-[-0.025em]"
          style={{ color: AUTH_COLORS.ink }}
        >
          Sign in to Vivid
        </h2>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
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

        <div className="space-y-1.5">
          <label
            htmlFor="signin-email"
            className="block text-[14px] font-medium"
            style={{ color: AUTH_COLORS.ink }}
          >
            Email address
          </label>
          <input
            id="signin-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            className={cn(
              "h-11 w-full rounded-[10px] border bg-white px-3.5 text-[15px] text-[#142326] outline-none transition-colors focus:border-[#3C9A9E] focus:ring-2 focus:ring-[#C0DEDF]",
              errors.email || serverError ? "border-[#B83A00]" : "border-[#C0DEDF]"
            )}
            {...emailField}
            onFocus={() => onSignalsChange({ focusedField: "email", submissionState: "idle" })}
            onBlur={(e) => {
              void emailField.onBlur(e);
              onSignalsChange({ focusedField: "none" });
            }}
            onChange={(e) => {
              void emailField.onChange(e);
              const len = e.target.value.length;
              onSignalsChange({ caretRatio: Math.min(1, len / 28) });
            }}
          />
          {errors.email && (
            <p role="alert" className="text-[13px]" style={{ color: AUTH_COLORS.error }}>
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="signin-password"
              className="block text-[14px] font-medium"
              style={{ color: AUTH_COLORS.ink }}
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              style={{ color: AUTH_COLORS.deepTeal }}
              className="text-[13px] font-medium hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="signin-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              className={cn(
                "h-11 w-full rounded-[10px] border bg-white px-3.5 pr-11 text-[15px] text-[#142326] outline-none transition-colors focus:border-[#3C9A9E] focus:ring-2 focus:ring-[#C0DEDF]",
                errors.password || serverError ? "border-[#B83A00]" : "border-[#C0DEDF]"
              )}
              {...passwordField}
              onFocus={() => onSignalsChange({ focusedField: "password", submissionState: "idle" })}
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
              className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[8px] text-[#526469] hover:bg-[#E9F7F8] hover:text-[#111718]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && (
            <p role="alert" className="text-[13px]" style={{ color: AUTH_COLORS.error }}>
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            style={{ backgroundColor: AUTH_COLORS.lime }}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-[10px] text-[15px] font-bold text-white shadow-sm transition-all duration-150 hover:opacity-95 active:scale-[0.99] disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Sign in
          </button>
        </div>

        <p className="pt-1 text-center text-[14px] text-[#526469]">
          New to Vivid?{" "}
          <button
            type="button"
            onClick={onSwitchToSignUp}
            style={{ color: AUTH_COLORS.deepTeal }}
            className="font-bold hover:underline"
          >
            Create an account
          </button>
        </p>
      </form>
    </div>
  );
}
