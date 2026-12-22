import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(60, "Full name must be at most 60 characters"),
    phone: z
      .string()
      .trim()
      .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
    email: z.string().trim().email("Enter a valid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Za-z]/, "Password must include at least one letter")
      .regex(/\d/, "Password must include at least one number"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const taskFormSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  imagePath: z.string().trim().optional().or(z.literal("")),
  shortDescription: z
    .string()
    .trim()
    .min(10, "Short description must be at least 10 characters")
    .max(240),
  instructions: z
    .string()
    .trim()
    .min(10, "Provide at least one clear instruction step"),
  category: z.string().trim().min(2, "Category is required"),
  taskUrl: z
    .string()
    .trim()
    .url("Enter a valid URL starting with https://")
    .optional()
    .or(z.literal("")),
  coinReward: z.coerce.number().int().positive("Coin reward must be a positive whole number").max(100000),
  proofType: z.enum(["screenshot", "text", "both"]),
  startsAt: z.string().min(1, "Start date is required"),
  endsAt: z.string().min(1, "Deadline is required"),
  maxCompletions: z.coerce.number().int().positive("Maximum completions must be at least 1").max(100000),
  difficulty: z.enum(["easy", "medium", "hard"]),
  estMinutes: z.coerce.number().int().positive("Estimated minutes must be positive").max(600),
  isFeatured: z.boolean().default(false),
  status: z.enum(["draft", "published", "unpublished", "archived"]),
});

export const reasonSchema = z.object({
  reason: z.string().trim().min(3, "Please provide a clear reason (at least 3 characters)").max(300),
});

export const walletAdjustmentSchema = z.object({
  amount: z.coerce
    .number()
    .int()
    .refine((n) => n !== 0, "Adjustment amount cannot be zero"),
  note: z.string().trim().min(3, "A reason is required for wallet adjustments").max(200),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type TaskFormInput = z.infer<typeof taskFormSchema>;
