import crypto from "crypto";
import { cookies } from "next/headers";
import {
  AppSettings,
  PlanTier,
  PublicUser,
  SaaSUser,
  SubscriptionStatus,
  UserRole,
} from "@/types/saas";
import { getPakistanDateString, getPlanByTier } from "./plans";

export const SESSION_COOKIE_NAME = "bise_saas_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured) return configured;
  // Deterministic fallback derived from env or local constant so sessions survive dev restarts
  const seed =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    "bise-paper-maker-local-dev-secret-v2";
  return crypto.createHash("sha256").update(seed).digest("hex");
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

interface SessionPayload {
  uid: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export function signSessionToken(user: Pick<SaaSUser, "id" | "role">): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    uid: user.id,
    role: user.role,
    iat: now,
    exp: now + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed?.uid || typeof parsed.exp !== "number") return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function setSessionCookie(user: Pick<SaaSUser, "id" | "role">): Promise<void> {
  const token = signSessionToken(user);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionPayload(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;
  return verifySessionToken(raw);
}

export function toPublicUser(user: SaaSUser, settings: AppSettings): PublicUser {
  const now = Date.now();
  const todayPkt = getPakistanDateString();
  const trialLimit =
    typeof user.trialLimitOverride === "number" && user.trialLimitOverride >= 0
      ? user.trialLimitOverride
      : settings.freeTrialPapers;

  const endMs = user.subscriptionEndsAt
    ? new Date(user.subscriptionEndsAt).getTime()
    : 0;

  let effectiveStatus: SubscriptionStatus = user.subscriptionStatus;
  let daysLeft = 0;

  if (user.role === "admin") {
    effectiveStatus = "active";
    daysLeft = 9999;
  } else if (user.subscriptionStatus === "suspended") {
    effectiveStatus = "suspended";
    daysLeft = 0;
  } else if (user.subscriptionStatus === "active") {
    if (endMs > now) {
      effectiveStatus = "active";
      daysLeft = Math.max(1, Math.ceil((endMs - now) / (1000 * 60 * 60 * 24)));
    } else {
      effectiveStatus = "expired";
      daysLeft = 0;
    }
  } else if (user.subscriptionStatus === "trial") {
    effectiveStatus = "trial";
    daysLeft = 0;
  } else {
    effectiveStatus = "expired";
    daysLeft = 0;
  }

  const effectivePlanTier: PlanTier =
    user.role === "admin"
      ? "academy_enterprise"
      : effectiveStatus === "active"
        ? user.planTier && user.planTier !== "free"
          ? user.planTier
          : "teacher_basic"
        : "free";

  const planDef = getPlanByTier(effectivePlanTier, settings);
  const planLabel = user.role === "admin" ? "Main Admin" : planDef.name;

  const papersToday =
    user.papersTodayDate === todayPkt ? Math.max(0, user.papersTodayCount) : 0;

  const dailyLimit =
    user.role === "admin"
      ? 9999
      : typeof user.dailyLimitOverride === "number" && user.dailyLimitOverride >= 0
        ? user.dailyLimitOverride
        : planDef.dailyLimit;

  const dailyRemaining = Math.max(0, dailyLimit - papersToday);
  const trialRemaining = Math.max(0, trialLimit - user.papersGenerated);

  const hasCustomDesign =
    user.role === "admin" ||
    (effectiveStatus === "active" && planDef.hasCustomDesign);

  let canGenerate = false;
  let limitReason: PublicUser["limitReason"] = "ok";

  if (user.role === "admin") {
    canGenerate = true;
    limitReason = "ok";
  } else if (effectiveStatus === "suspended") {
    canGenerate = false;
    limitReason = "suspended";
  } else if (effectiveStatus === "active") {
    if (dailyRemaining > 0) {
      canGenerate = true;
      limitReason = "ok";
    } else {
      canGenerate = false;
      limitReason = "daily_limit_reached";
    }
  } else if (effectiveStatus === "trial") {
    if (trialRemaining > 0) {
      canGenerate = true;
      limitReason = "ok";
    } else {
      canGenerate = false;
      limitReason = "trial_exhausted";
    }
  } else {
    canGenerate = false;
    limitReason = "expired";
  }

  // Strip passwordHash safely
  const { passwordHash: _ignored, ...rest } = user;
  void _ignored;

  const isPartner = user.role === "partner";
  const directCommissionPercent = isPartner
    ? (settings.partnerReferralCommissionPercent ?? 50)
    : (settings.referralCommissionPercent ?? 30);
  const nestedCommissionPercent = isPartner
    ? (settings.partnerNestedReferralCommissionPercent ?? 10)
    : (settings.nestedReferralCommissionPercent ?? 5);

  return {
    ...rest,
    effectiveStatus,
    effectivePlanTier,
    planLabel,
    trialLimit,
    trialRemaining,
    papersToday,
    dailyLimit,
    dailyRemaining,
    hasCustomDesign,
    canGenerate,
    limitReason,
    daysLeft,
    directCommissionPercent,
    nestedCommissionPercent,
  };
}

export function generateReferralCodeFromName(nameOrUsername: string): string {
  const clean = nameOrUsername
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
  const prefix = clean.length >= 3 ? clean : "TEACH";
  const rand = crypto.randomInt(100, 999).toString();
  return `${prefix}${rand}`;
}

