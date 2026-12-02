import crypto from "crypto";
import type { AuthUser } from "./auth-service";

function getSessionSecret(): string {
  return (
    process.env.AUTH_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "mkn-dubai-local-session-secret-change-in-prod"
  );
}

function computeHmac(payloadBase64: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(payloadBase64)
    .digest("base64url");
}

/**
 * Signs an AuthUser payload into an HMAC-SHA256 tamper-proof session token.
 * Format: <base64url(json)>.<base64url(hmac)>
 */
export function signSessionToken(user: AuthUser): string {
  const payload = Buffer.from(JSON.stringify(user), "utf-8").toString("base64url");
  const signature = computeHmac(payload);
  return `${payload}.${signature}`;
}

/**
 * Verifies an HMAC-SHA256 signed session token and returns the AuthUser,
 * or null if missing, malformed, or tampered with.
 */
export function verifySessionToken(token: string | undefined | null): AuthUser | null {
  if (!token || typeof token !== "string") return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payload, providedSig] = parts;
  if (!payload || !providedSig) return null;

  const expectedSig = computeHmac(payload);
  const providedBuf = Buffer.from(providedSig, "utf-8");
  const expectedBuf = Buffer.from(expectedSig, "utf-8");

  if (providedBuf.length !== expectedBuf.length) {
    return null;
  }

  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = Buffer.from(payload, "base64url").toString("utf-8");
    const parsed = JSON.parse(decoded) as AuthUser;
    if (!parsed || !parsed.id || !parsed.email || !parsed.role) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

