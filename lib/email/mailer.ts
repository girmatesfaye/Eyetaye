// Transactional email delivery adapter supporting Resend API with safe unconfigured fallback.
export interface EmailSendResult {
  sent: boolean;
  reason?: string;
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return { sent: false, reason: "EMAIL_PROVIDER_UNCONFIGURED" };

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM?.trim() || "Eyetaye <noreply@Eyetaye.com>",
        to: [params.to],
        subject: params.subject,
        text: params.text,
        html: params.html,
      }),
      cache: "no-store",
    });
    if (!response.ok) {
      console.error("[email] Transactional email delivery failed:", response.status);
      return { sent: false, reason: `HTTP_${response.status}` };
    }
    return { sent: true };
  } catch (error) {
    console.error("[email] Transactional email request error:", error);
    return { sent: false, reason: "NETWORK_ERROR" };
  }
}

/** Sends an email verification link via Resend when RESEND_API_KEY is configured. */
export async function sendVerificationEmail(
  to: string,
  verificationUrl: string,
): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || "Eyetaye <noreply@Eyetaye.com>";

  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      console.warn("[email] RESEND_API_KEY is not configured; verification email not sent.");
    }
    return { sent: false, reason: "EMAIL_PROVIDER_UNCONFIGURED" };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: "Verify your Eyetaye email address",
        html: `<p>Welcome to Eyetaye.</p><p>Please verify your email address by opening the link below:</p><p><a href="${verificationUrl}">Verify email address</a></p><p>This link expires in 24 hours.</p>`,
        text: `Welcome to Eyetaye.\n\nVerify your email address by opening this link (expires in 24 hours):\n${verificationUrl}`,
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      console.error("[email] Verification email delivery failed:", response.status, errorText);
      return { sent: false, reason: `HTTP_${response.status}` };
    }

    return { sent: true };
  } catch (error) {
    console.error("[email] Verification email request error:", error);
    return { sent: false, reason: "NETWORK_ERROR" };
  }
}

/** Sends a password reset link via Resend when RESEND_API_KEY is configured. */
export async function sendPasswordResetEmail(
  to: string,
  resetUrl: string,
): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || "Eyetaye <noreply@Eyetaye.com>";

  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      console.warn("[email] RESEND_API_KEY is not configured; password reset email not sent.");
    }
    return { sent: false, reason: "EMAIL_PROVIDER_UNCONFIGURED" };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: "Reset your Eyetaye password",
        html: `<p>We received a request to reset your Eyetaye password.</p><p>Click the link below to set a new password (expires in 1 hour):</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
        text: `We received a request to reset your Eyetaye password.\n\nOpen this link to set a new password (expires in 1 hour):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      console.error("[email] Password reset email delivery failed:", response.status, errorText);
      return { sent: false, reason: `HTTP_${response.status}` };
    }

    return { sent: true };
  } catch (error) {
    console.error("[email] Password reset email request error:", error);
    return { sent: false, reason: "NETWORK_ERROR" };
  }
}

