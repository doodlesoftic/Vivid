"use server";

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { loginSchema, registerSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

export interface ActionResult {
  success: boolean;
  error?: string;
  redirectTo?: string;
  status?: string;
}

export async function loginUserAction(formData: {
  email: string;
  password: string;
}): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid credentials." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email.toLowerCase(),
    password: parsed.data.password,
  });

  if (error || !data.user) {
    const msg = error?.message?.toLowerCase() || "";
    if (msg.includes("email not confirmed")) {
      return {
        success: false,
        error: "Your email is not confirmed yet. Please check your inbox or ask the admin to confirm your account.",
      };
    }
    return { success: false, error: "Invalid email or password." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", data.user.id)
    .single();

  if (!profile) {
    await supabase.auth.signOut();
    return { success: false, error: "Account profile not found." };
  }

  if (profile.role === "admin") {
    await supabase.auth.signOut();
    return {
      success: false,
      error: "Please use the Admin Login link at the bottom of the page.",
    };
  }

  if (profile.status === "approved") {
    return { success: true, redirectTo: "/home" };
  }
  return { success: true, redirectTo: "/pending" };
}

export async function registerUserAction(formData: {
  fullName: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Check your inputs." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email.toLowerCase(),
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName.trim(),
        phone: parsed.data.phone.trim(),
      },
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("already") || msg.includes("registered")) {
      return { success: false, error: "An account with this email already exists." };
    }
    if (msg.includes("phone") || msg.includes("duplicate")) {
      return { success: false, error: "An account with this phone number already exists." };
    }
    return { success: false, error: error.message };
  }

  if (!data.session) {
    // Email is auto-confirmed by handle_new_user trigger; sign in so user lands on /pending
    const { data: signInData } = await supabase.auth.signInWithPassword({
      email: parsed.data.email.toLowerCase(),
      password: parsed.data.password,
    });
    if (!signInData.session) {
      return { success: true, redirectTo: "/pending", status: "pending" };
    }
  }

  return { success: true, redirectTo: "/pending", status: "pending" };
}

export async function loginAdminAction(formData: {
  email: string;
  password: string;
}): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: "Invalid credentials." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email.toLowerCase(),
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { success: false, error: "Invalid credentials." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", data.user.id)
    .single();

  if (!profile || profile.role !== "admin" || profile.status !== "approved") {
    await supabase.auth.signOut();
    return { success: false, error: "Invalid credentials." };
  }

  return { success: true, redirectTo: "/admin" };
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function checkMyStatusAction(): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { success: false, redirectTo: "/" };
  if (user.role === "admin") return { success: true, redirectTo: "/admin", status: user.status };
  if (user.status === "approved") {
    return { success: true, redirectTo: "/home", status: "approved" };
  }
  return { success: true, status: user.status };
}

export async function changePasswordAction(input: {
  newPassword: string;
  confirmPassword: string;
}): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { success: false, error: "Please sign in first." };

  if (input.newPassword.length < 8) {
    return { success: false, error: "Password must be at least 8 characters." };
  }
  if (input.newPassword !== input.confirmPassword) {
    return { success: false, error: "Passwords do not match." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: input.newPassword,
  });

  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function requestPasswordResetAction(email: string): Promise<ActionResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { success: false, error: "Please enter a valid email address." };
  }

  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://vivid-woad-ten.vercel.app";
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo: `${siteUrl}/reset-password`,
  });

  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function updateUpiIdAction(upiId: string): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { success: false, error: "Please sign in first." };

  const clean = upiId.trim();
  if (clean && !/^[a-zA-Z0-9._-]{2,250}@[a-zA-Z0-9]{2,64}$/.test(clean)) {
    return { success: false, error: "Enter a valid UPI ID (e.g. name@okicici or 9876543210@ybl)." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_my_upi_id", {
    p_upi_id: clean,
  });

  if (error) return { success: false, error: error.message };
  return { success: true };
}
