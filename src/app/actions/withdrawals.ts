"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export interface WithdrawalActionResult {
  success: boolean;
  error?: string;
}

export async function requestWithdrawalAction(input: {
  amount: number;
  upiId: string;
}): Promise<WithdrawalActionResult> {
  const user = await getSessionUser();
  if (!user || user.role !== "user" || user.status !== "approved") {
    return { success: false, error: "Approved user account required." };
  }

  const amount = Math.floor(Number(input.amount));
  const upiId = (input.upiId || "").trim();
  if (!Number.isFinite(amount) || amount <= 0) {
    return { success: false, error: "Enter a valid coin amount greater than zero." };
  }
  if (!/^[a-zA-Z0-9._-]{2,250}@[a-zA-Z0-9]{2,64}$/.test(upiId)) {
    return {
      success: false,
      error: "Enter a valid UPI ID (e.g. name@okicici or 9876543210@ybl).",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("request_withdrawal", {
    p_amount: amount,
    p_upi_id: upiId,
  });

  if (error) return { success: false, error: error.message };

  revalidatePath("/wallet");
  revalidatePath("/home");
  revalidatePath("/profile");
  revalidatePath("/admin");
  revalidatePath("/admin/withdrawals");
  revalidatePath("/admin/notifications");
  return { success: true };
}

export async function acceptWithdrawalAction(input: {
  requestId: string;
  note?: string;
}): Promise<WithdrawalActionResult> {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    return { success: false, error: "Admin access required." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_withdrawal", {
    p_request_id: input.requestId,
    p_note: (input.note || "").trim(),
  });

  if (error) return { success: false, error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/withdrawals");
  revalidatePath("/wallet");
  revalidatePath("/home");
  revalidatePath("/notifications");
  return { success: true };
}

export async function approveWithdrawalAction(input: {
  requestId: string;
  note?: string;
}): Promise<WithdrawalActionResult> {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    return { success: false, error: "Admin access required." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_withdrawal", {
    p_request_id: input.requestId,
    p_note: (input.note || "").trim(),
  });

  if (error) return { success: false, error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/withdrawals");
  revalidatePath("/admin/users");
  revalidatePath("/wallet");
  revalidatePath("/home");
  return { success: true };
}

export async function rejectWithdrawalAction(input: {
  requestId: string;
  note: string;
}): Promise<WithdrawalActionResult> {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    return { success: false, error: "Admin access required." };
  }

  if ((input.note || "").trim().length < 3) {
    return { success: false, error: "Please provide a clear reason." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_withdrawal", {
    p_request_id: input.requestId,
    p_note: input.note.trim(),
  });

  if (error) return { success: false, error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/withdrawals");
  revalidatePath("/wallet");
  revalidatePath("/home");
  return { success: true };
}
