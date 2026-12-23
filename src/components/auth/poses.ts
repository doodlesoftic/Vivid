export const AUTH_COLORS = {
  teal: "#31B0C0",
  lime: "#C7FF1A",
  deepTeal: "#17717D",
  ink: "#111718",
  paleTeal: "#E9F7F8",
  error: "#D9482B",
  white: "#FFFFFF",
} as const;

export type AuthMode = "signin" | "signup";

export type CharacterMood =
  | "idle"
  | "hover"
  | "name_phone"
  | "email"
  | "password_hidden"
  | "password_visible"
  | "confirm_match"
  | "confirm_mismatch"
  | "error"
  | "pending"
  | "submitting"
  | "signin_success"
  | "signup_success";

export interface CharacterReactionState {
  mood: CharacterMood;
  caretRatio: number; // 0..1 inside active email/text input
  isPasswordVisible: boolean;
  confirmMatches: boolean | null;
}

export interface CharacterPose {
  lean: number; // degrees
  bend: number; // px horizontal top bend
  height: number; // scaleY
  squash: number; // scaleX
  faceOffsetX: number; // px
  faceOffsetY: number; // px
  pupilX: number; // px
  pupilY: number; // px
  eyesClosed?: boolean;
  expression: "smile" | "neutral" | "wary" | "puzzled" | "sad" | "happy" | "patient";
}

export const NEUTRAL_POSE: CharacterPose = {
  lean: 0,
  bend: 0,
  height: 1,
  squash: 1,
  faceOffsetX: 0,
  faceOffsetY: 0,
  pupilX: 0,
  pupilY: 0,
  eyesClosed: false,
  expression: "smile",
};

export interface AuthFormSignals {
  focusedField: "none" | "fullName" | "phone" | "email" | "password" | "confirmPassword";
  isPasswordVisible: boolean;
  caretRatio: number;
  confirmStatus: "idle" | "match" | "mismatch";
  submissionState: "idle" | "submitting" | "error" | "pending" | "signin_success" | "signup_success";
  isHoveringPanel: boolean;
}

// Priority order per spec:
// success or submitting > error > password visible > password focused > other field focused > hover > idle
export function deriveMood(signals: AuthFormSignals): CharacterMood {
  if (signals.submissionState === "signin_success") return "signin_success";
  if (signals.submissionState === "signup_success") return "signup_success";
  if (signals.submissionState === "submitting") return "submitting";
  if (signals.submissionState === "pending") return "pending";
  if (signals.submissionState === "error") return "error";
  if (signals.isPasswordVisible) return "password_visible";
  if (signals.focusedField === "password") return "password_hidden";
  if (signals.confirmStatus === "mismatch" && signals.focusedField === "none") {
    return "confirm_mismatch";
  }
  if (signals.confirmStatus === "match" && signals.focusedField === "confirmPassword") {
    return "confirm_match";
  }
  if (signals.focusedField === "email") return "email";
  if (signals.focusedField === "fullName" || signals.focusedField === "phone") {
    return "name_phone";
  }
  if (signals.isHoveringPanel) return "hover";
  return "idle";
}
