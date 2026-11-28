import "dotenv/config";

import { Secret, TOTP } from "otpauth";
import { prisma } from "../lib/prisma";

async function printAdminTotpCode() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("This local TOTP helper is disabled in production.");
  }

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!email) throw new Error("Set ADMIN_EMAIL in .env to identify the admin account.");

  const admin = await prisma.user.findUnique({
    where: { email },
    select: { role: true, totpEnabled: true, totpSecretEnc: true },
  });
  if (!admin || admin.role !== "ADMIN" || !admin.totpEnabled || !admin.totpSecretEnc) {
    throw new Error("No enabled TOTP setup was found for the configured admin account.");
  }

  const totp = new TOTP({
    secret: Secret.fromBase32(admin.totpSecretEnc),
    digits: 6,
    period: 30,
    issuer: "KlipET",
  });
  const remainingSeconds = 30 - (Math.floor(Date.now() / 1000) % 30);
  console.log(`Current admin verification code: ${totp.generate()}`);
  console.log(`Enter it promptly; it expires in about ${remainingSeconds} seconds.`);
}

printAdminTotpCode()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unable to generate admin TOTP code.";
    console.error(message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });