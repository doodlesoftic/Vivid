"use server";

import { redirect } from "next/navigation";
import { clearSessionCookie, getSessionUser, setSessionCookie } from "@/lib/auth";
import { createId, hashPassword, readDb, verifyPassword, writeDb } from "@/lib/db";
import { loginSchema, registerSchema } from "@/lib/schemas";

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

  const db = readDb();
  const email = parsed.data.email.toLowerCase();
  const user = db.profiles.find((p) => p.email.toLowerCase() === email);

  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return { success: false, error: "Invalid email or password." };
  }

  if (user.role === "admin") {
    return {
      success: false,
      error: "Please use the Admin Login link at the bottom of the page.",
    };
  }

  await setSessionCookie(user.id, "user");

  if (user.status === "approved") {
    return { success: true, redirectTo: "/tasks" };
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

  const db = readDb();
  const email = parsed.data.email.toLowerCase();
  const phone = parsed.data.phone.trim();

  if (db.profiles.some((p) => p.email.toLowerCase() === email)) {
    return { success: false, error: "An account with this email already exists." };
  }
  if (db.profiles.some((p) => p.phone === phone)) {
    return { success: false, error: "An account with this phone number already exists." };
  }

  const newUser = {
    id: createId("user"),
    fullName: parsed.data.fullName.trim(),
    phone,
    email,
    passwordHash: hashPassword(parsed.data.password),
    role: "user" as const,
    status: "pending" as const,
    statusReason: null,
    createdAt: new Date().toISOString(),
  };

  db.profiles.unshift(newUser);
  writeDb(db);

  await setSessionCookie(newUser.id, "user");
  return { success: true, redirectTo: "/pending" };
}

export async function loginAdminAction(formData: {
  email: string;
  password: string;
}): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: "Invalid credentials." };
  }

  const db = readDb();
  const email = parsed.data.email.toLowerCase();
  const user = db.profiles.find((p) => p.email.toLowerCase() === email);

  // Generic error for non-admins or wrong password
  if (!user || user.role !== "admin" || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return { success: false, error: "Invalid credentials." };
  }

  await setSessionCookie(user.id, "admin");
  return { success: true, redirectTo: "/admin" };
}

export async function logoutAction() {
  await clearSessionCookie();
  redirect("/");
}

export async function checkMyStatusAction(): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { success: false, redirectTo: "/" };
  if (user.role === "admin") return { success: true, redirectTo: "/admin", status: user.status };
  if (user.status === "approved") {
    return { success: true, redirectTo: "/tasks", status: "approved" };
  }
  return { success: true, status: user.status };
}
