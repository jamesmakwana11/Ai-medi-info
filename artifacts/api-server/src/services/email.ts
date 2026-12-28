import nodemailer from "nodemailer";
import { logger } from "../lib/logger";

function getTransporter() {
  const host = process.env["SMTP_HOST"];
  const port = process.env["SMTP_PORT"];
  const user = process.env["SMTP_USER"];
  const pass = process.env["SMTP_PASS"];

  if (!host || !port || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port: Number(port),
    secure: Number(port) === 465,
    auth: { user, pass },
  });
}

export async function sendPasswordResetEmail(toEmail: string, resetUrl: string): Promise<void> {
  const transporter = getTransporter();
  const from = process.env["SMTP_FROM"] ?? "MediInfo AI <no-reply@mediinfo.app>";

  const subject = "Reset your MediInfo AI password";
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto;">
      <h2 style="color:#2563EB;">Reset your password</h2>
      <p>We received a request to reset the password for your MediInfo AI account.</p>
      <p><a href="${resetUrl}" style="display:inline-block;background:#2563EB;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;">Reset Password</a></p>
      <p>This link expires in 1 hour. If you didn't request this, you can safely ignore this email.</p>
    </div>
  `;

  if (!transporter) {
    // SMTP isn't configured yet (e.g. still setting up during trial) — log the
    // link instead of failing outright, so forgot-password remains testable.
    logger.warn(
      { toEmail, resetUrl },
      "SMTP not configured (set SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS) — logging reset link instead of emailing it",
    );
    return;
  }

  await transporter.sendMail({ from, to: toEmail, subject, html });
}
