import "dotenv/config";

import { chmod, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { prisma } from "../lib/prisma";
import { createTotpUri } from "../lib/auth/totp";

async function exportAdminTotpSetup() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!email) throw new Error("Set ADMIN_EMAIL in .env to identify the admin account.");

  const admin = await prisma.user.findUnique({
    where: { email },
    select: { email: true, role: true, totpEnabled: true, totpSecretEnc: true },
  });
  if (!admin || admin.role !== "ADMIN" || !admin.totpEnabled || !admin.totpSecretEnc) {
    throw new Error("No enabled TOTP setup was found for the configured admin account.");
  }

  const outputPath = resolve(process.cwd(), ".admin-totp-setup.txt");
  await writeFile(outputPath, `${createTotpUri(admin.totpSecretEnc, admin.email ?? email)}\n`, {
    encoding: "utf8",
    mode: 0o600,
  });
  await chmod(outputPath, 0o600);
  console.log("Admin authenticator setup URI written to .admin-totp-setup.txt. Do not share or commit this file.");
}

exportAdminTotpSetup()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unable to export admin TOTP setup.";
    console.error(message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });