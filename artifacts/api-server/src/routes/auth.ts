import { Router, type IRouter, type Request, type Response } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, passwordResetTokensTable } from "@workspace/db";
import {
  hashPassword,
  verifyPassword,
  signAuthToken,
  generatePasswordResetToken,
  hashResetToken,
  isValidEmail,
} from "../lib/auth";
import { requireAuth } from "../middlewares/auth";
import { sendPasswordResetEmail } from "../services/email";
import { logger } from "../lib/logger";

const authRouter: IRouter = Router();

function getAppBaseUrl(): string {
  const domain = process.env["EXPO_PUBLIC_DOMAIN"];
  if (domain) return domain.startsWith("http") ? domain : `https://${domain}`;
  const port = process.env["PORT"] ?? "3000";
  return `http://localhost:${port}`;
}

// ─── Signup ─────────────────────────────────────────────────────────────────
authRouter.post("/auth/signup", async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };

  if (!email || !isValidEmail(email)) {
    res.status(400).json({ error: "A valid email is required" });
    return;
  }
  if (!password || password.length < 8) {
    res.status(400).json({ error: "Password must be at least 8 characters" });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const existing = await db.select().from(usersTable).where(eq(usersTable.email, normalizedEmail)).limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }

    const passwordHash = await hashPassword(password);
    const [user] = await db
      .insert(usersTable)
      .values({ email: normalizedEmail, passwordHash })
      .returning();

    if (!user) throw new Error("Failed to create user");

    const token = signAuthToken(user.id);
    res.status(201).json({ token, email: user.email });
  } catch (err) {
    logger.error({ err }, "Signup failed");
    res.status(500).json({ error: "Could not create account. Please try again." });
  }
});

// ─── Login ──────────────────────────────────────────────────────────────────
authRouter.post("/auth/login", async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };

  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required" });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, normalizedEmail)).limit(1);
    if (!user) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const token = signAuthToken(user.id);
    res.json({ token, email: user.email });
  } catch (err) {
    logger.error({ err }, "Login failed");
    res.status(500).json({ error: "Could not log in. Please try again." });
  }
});

// ─── Current user ───────────────────────────────────────────────────────────
authRouter.get("/auth/me", requireAuth, async (req, res) => {
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.json({ email: user.email });
  } catch (err) {
    logger.error({ err }, "Fetching current user failed");
    res.status(500).json({ error: "Could not fetch account details" });
  }
});

// ─── Forgot password ────────────────────────────────────────────────────────
authRouter.post("/auth/forgot-password", async (req, res) => {
  const { email } = req.body as { email?: string };

  if (!email || !isValidEmail(email)) {
    res.status(400).json({ error: "A valid email is required" });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, normalizedEmail)).limit(1);

    // Always respond the same way whether or not the account exists, so this
    // endpoint can't be used to discover which emails have accounts.
    if (user) {
      const { raw, hash } = generatePasswordResetToken();
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await db.insert(passwordResetTokensTable).values({
        userId: user.id,
        tokenHash: hash,
        expiresAt,
      });

      const resetUrl = `${getAppBaseUrl()}/reset-password?token=${raw}`;
      await sendPasswordResetEmail(user.email, resetUrl);
    }

    res.json({ message: "If an account exists for that email, a reset link has been sent." });
  } catch (err) {
    logger.error({ err }, "Forgot-password request failed");
    res.status(500).json({ error: "Could not process request. Please try again." });
  }
});

// ─── Reset password (API) ───────────────────────────────────────────────────
authRouter.post("/auth/reset-password", async (req, res) => {
  const { token, newPassword } = req.body as { token?: string; newPassword?: string };

  if (!token) {
    res.status(400).json({ error: "Reset token is required" });
    return;
  }
  if (!newPassword || newPassword.length < 8) {
    res.status(400).json({ error: "Password must be at least 8 characters" });
    return;
  }

  try {
    const tokenHash = hashResetToken(token);
    const [resetRecord] = await db
      .select()
      .from(passwordResetTokensTable)
      .where(eq(passwordResetTokensTable.tokenHash, tokenHash))
      .limit(1);

    if (!resetRecord || resetRecord.usedAt || resetRecord.expiresAt < new Date()) {
      res.status(400).json({ error: "This reset link is invalid or has expired" });
      return;
    }

    const passwordHash = await hashPassword(newPassword);
    await db.update(usersTable).set({ passwordHash }).where(eq(usersTable.id, resetRecord.userId));
    await db
      .update(passwordResetTokensTable)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokensTable.id, resetRecord.id));

    res.json({ message: "Password updated successfully. You can now log in." });
  } catch (err) {
    logger.error({ err }, "Reset-password failed");
    res.status(500).json({ error: "Could not reset password. Please try again." });
  }
});

// ─── Reset password (web page, opened from the email link) ─────────────────
export function resetPasswordPageHandler(req: Request, res: Response): void {
  const token = typeof req.query["token"] === "string" ? req.query["token"] : "";
  const safeToken = token.replace(/[^a-f0-9]/gi, "");

  res.type("html").send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Reset Password — MediInfo AI</title>
<style>
  body { font-family: -apple-system, Arial, sans-serif; background: #F8FAFC; margin: 0; padding: 40px 16px; }
  .card { max-width: 400px; margin: 0 auto; background: #fff; border-radius: 16px; padding: 28px; box-shadow: 0 4px 16px rgba(0,0,0,0.06); }
  h1 { font-size: 20px; color: #0F172A; margin: 0 0 16px; }
  label { font-size: 13px; color: #334155; display: block; margin: 14px 0 6px; }
  input { width: 100%; box-sizing: border-box; padding: 12px; border-radius: 10px; border: 1px solid #E2E8F0; font-size: 15px; }
  button { width: 100%; margin-top: 20px; padding: 13px; background: #2563EB; color: #fff; border: none; border-radius: 10px; font-size: 15px; font-weight: 600; cursor: pointer; }
  button:disabled { opacity: 0.6; }
  #msg { margin-top: 14px; font-size: 14px; }
</style>
</head>
<body>
  <div class="card">
    <h1>Set a new password</h1>
    <form id="form">
      <label for="password">New password</label>
      <input id="password" type="password" minlength="8" required placeholder="At least 8 characters" />
      <label for="confirm">Confirm password</label>
      <input id="confirm" type="password" minlength="8" required placeholder="Re-enter password" />
      <button type="submit">Update password</button>
    </form>
    <div id="msg"></div>
  </div>
  <script>
    const token = ${JSON.stringify(safeToken)};
    const form = document.getElementById('form');
    const msg = document.getElementById('msg');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const password = document.getElementById('password').value;
      const confirm = document.getElementById('confirm').value;
      if (password !== confirm) { msg.textContent = 'Passwords do not match.'; msg.style.color = '#EF4444'; return; }
      form.querySelector('button').disabled = true;
      try {
        const res = await fetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, newPassword: password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Something went wrong');
        msg.style.color = '#10B981';
        msg.textContent = data.message + ' You can close this page and log in from the app.';
        form.style.display = 'none';
      } catch (err) {
        msg.style.color = '#EF4444';
        msg.textContent = err.message;
        form.querySelector('button').disabled = false;
      }
    });
  </script>
</body>
</html>`);
}

export default authRouter;
