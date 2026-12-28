import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";

const JWT_SECRET: string = (() => {
  const secret = process.env["JWT_SECRET"];
  if (!secret) {
    throw new Error(
      "JWT_SECRET must be set. Generate one with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"",
    );
  }
  return secret;
})();

const JWT_EXPIRES_IN = "30d";

export interface AuthTokenPayload {
  userId: number;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signAuthToken(userId: number): string {
  return jwt.sign({ userId } satisfies AuthTokenPayload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  try {
    const decoded: unknown = jwt.verify(token, JWT_SECRET);
    if (
      decoded &&
      typeof decoded === "object" &&
      "userId" in decoded &&
      typeof (decoded as { userId: unknown }).userId === "number"
    ) {
      return { userId: (decoded as { userId: number }).userId };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Returns a raw token (to email to the user) and its SHA-256 hash (to store
 * in the DB). We never store the raw, recoverable token.
 */
export function generatePasswordResetToken(): { raw: string; hash: string } {
  const raw = crypto.randomBytes(32).toString("hex");
  const hash = crypto.createHash("sha256").update(raw).digest("hex");
  return { raw, hash };
}

export function hashResetToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
