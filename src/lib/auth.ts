import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readDb, toPublicProfile, type PublicProfile } from "@/lib/db";

const SESSION_COOKIE_NAME = "vivid_session";
const SESSION_SECRET =
  process.env.VIVID_SESSION_SECRET ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  "vivid-dev-local-session-secret-change-in-production";

interface SessionPayload {
  userId: string;
  role: "user" | "admin";
  exp: number;
}

function sign(value: string): string {
  return crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(value)
    .digest("base64url");
}

function encodeSession(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = sign(data);
  return `${data}.${signature}`;
}

function decodeSession(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, signature] = parts;
  const expected = sign(data);
  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed.userId || !parsed.role || typeof parsed.exp !== "number") return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: string, role: "user" | "admin") {
  const cookieStore = await cookies();
  const token = encodeSession({
    userId,
    role,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
  });
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionUser(): Promise<PublicProfile | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const session = decodeSession(token);
  if (!session) return null;

  const db = readDb();
  const profile = db.profiles.find((p) => p.id === session.userId);
  if (!profile) return null;

  return toPublicProfile(db, profile);
}

export async function requireApprovedUser(): Promise<PublicProfile> {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.role === "admin") redirect("/admin");
  if (user.status !== "approved") redirect("/pending");
  return user;
}

export async function requireAdminUser(): Promise<PublicProfile> {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (user.role !== "admin") redirect("/admin/login");
  return user;
}
