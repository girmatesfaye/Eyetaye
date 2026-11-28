import "dotenv/config";

import { prisma } from "../lib/prisma";
import { hashPassword } from "../lib/auth/password";
import { createAdminTotpSecret, createTotpUri } from "../lib/auth/totp";
import { z } from "zod";

const adminSeedSchema = z.object({
  email: z.string().trim().email().transform((email) => email.toLowerCase()),
  password: z.string().min(12).max(128),
  totpSecret: z.string().optional(),
});

async function seedAdmin() {
  const parsed = adminSeedSchema.safeParse({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    totpSecret: process.env.ADMIN_TOTP_SECRET,
  });

  if (!parsed.success) {
    throw new Error("Set a valid ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters in .env.");
  }

  const { email, password } = parsed.data;
  const configuredTotpSecret = parsed.data.totpSecret?.trim();
  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing && existing.role !== "ADMIN") {
    throw new Error("That email is already assigned to a non-admin account; choose a different ADMIN_EMAIL.");
  }

  const existingTotpSecret = existing?.totpEnabled ? existing.totpSecretEnc : null;
  const shouldGenerateTotp = !configuredTotpSecret && !existingTotpSecret;
  const totpSecret = configuredTotpSecret || existingTotpSecret || createAdminTotpSecret();
  const passwordHash = await hashPassword(password);
  const now = new Date();

  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: {
        passwordHash,
        role: "ADMIN",
        emailVerifiedAt: existing.emailVerifiedAt ?? now,
        totpSecretEnc: totpSecret,
        totpEnabled: true,
        isBanned: false,
      },
    });
  } else {
    await prisma.user.create({
      data: {
        email,
        passwordHash,
        role: "ADMIN",
        emailVerifiedAt: now,
        totpSecretEnc: totpSecret,
        totpEnabled: true,
      },
    });
  }

  console.log(`Admin account ready for ${email}.`);
  if (shouldGenerateTotp || configuredTotpSecret) {
    console.log("Add this account to an authenticator app before signing in:");
    console.log(createTotpUri(totpSecret, email));
  }
}

seedAdmin()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Admin seed failed.";
    console.error(message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
