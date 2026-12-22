"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Eye, EyeOff, UserPlus } from "lucide-react";
import { registerUserAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerSchema, type RegisterInput } from "@/lib/schemas";

export function RegisterForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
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

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    const result = await registerUserAction(values);
    if (!result.success) {
      setServerError(result.error || "Unable to register.");
      return;
    }
    router.push(result.redirectTo || "/pending");
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[10px] border border-scarlet/30 bg-error-tint px-3.5 py-2.5 text-[14px] text-scarlet"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="full-name">Full name</Label>
        <Input
          id="full-name"
          placeholder="2 to 60 characters"
          hasError={!!errors.fullName}
          {...register("fullName")}
        />
        {errors.fullName && (
          <p role="alert" className="text-[13px] text-scarlet">
            {errors.fullName.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="phone">Mobile number (10-digit Indian)</Label>
        <Input
          id="phone"
          type="tel"
          inputMode="numeric"
          placeholder="9876543210"
          hasError={!!errors.phone}
          {...register("phone")}
        />
        {errors.phone && (
          <p role="alert" className="text-[13px] text-scarlet">
            {errors.phone.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reg-email">Email address</Label>
        <Input
          id="reg-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          hasError={!!errors.email}
          {...register("email")}
        />
        {errors.email && (
          <p role="alert" className="text-[13px] text-scarlet">
            {errors.email.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reg-password">Password</Label>
        <div className="relative">
          <Input
            id="reg-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="8+ chars, letter & number"
            hasError={!!errors.password}
            className="pr-11"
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

      <div className="space-y-1.5">
        <Label htmlFor="confirm-password">Confirm password</Label>
        <Input
          id="confirm-password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Repeat your password"
          hasError={!!errors.confirmPassword}
          {...register("confirmPassword")}
        />
        {errors.confirmPassword && (
          <p role="alert" className="text-[13px] text-scarlet">
            {errors.confirmPassword.message}
          </p>
        )}
      </div>

      <Button type="submit" variant="cta" size="lg" className="w-full" isLoading={isSubmitting}>
        <UserPlus aria-hidden="true" />
        Register account
      </Button>

      <p className="pt-1 text-center text-[14px] text-muted-text">
        Already have an account?{" "}
        <Link href="/" className="font-medium text-aegean hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
