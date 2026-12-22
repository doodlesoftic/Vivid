"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Eye, EyeOff, LogIn } from "lucide-react";
import { loginUserAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginSchema, type LoginInput } from "@/lib/schemas";

export function UserLoginForm() {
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

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    const result = await loginUserAction(values);
    if (!result.success) {
      setServerError(result.error || "Unable to sign in.");
      return;
    }
    router.push(result.redirectTo || "/tasks");
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[10px] border border-scarlet/30 bg-error-tint px-3.5 py-3 text-[14px] text-scarlet"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="user-email">Email address</Label>
        <Input
          id="user-email"
          type="email"
          autoComplete="email"
          placeholder="aarav@vivid.app"
          className="h-12"
          hasError={!!errors.email}
          {...register("email")}
        />
        {errors.email && (
          <p role="alert" className="text-[13px] text-scarlet">
            {errors.email.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="user-password">Password</Label>
        <div className="relative">
          <Input
            id="user-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            hasError={!!errors.password}
            className="h-12 pr-12"
            {...register("password")}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[8px] text-muted-text hover:bg-linen-subtle hover:text-ink"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.password && (
          <p role="alert" className="text-[13px] text-scarlet">
            {errors.password.message}
          </p>
        )}
      </div>

      <div className="pt-1">
        <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={isSubmitting}>
          <LogIn aria-hidden="true" />
          Sign in
        </Button>
      </div>

      <p className="text-center text-[14px] text-muted-text">
        New to Vivid?{" "}
        <Link href="/register" className="font-medium text-aegean hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
