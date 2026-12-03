// Idempotent seed script that registers default SystemSetting syscodes without overwriting live values.
import "dotenv/config";

import { prisma } from "../lib/prisma";
import { SYSTEM_SETTING_DEFINITIONS } from "../lib/system-settings";

// Upserts every registered syscode so new deployments add missing settings while preserving admin toggles.
async function seedSystemSettings() {
  for (const def of Object.values(SYSTEM_SETTING_DEFINITIONS)) {
    await prisma.systemSetting.upsert({
      where: { syscode: def.syscode },
      create: {
        syscode: def.syscode,
        description: def.description,
        value: def.defaultValue,
      },
      update: {
        description: def.description,
      },
    });
  }
  console.log(
    `Seeded ${Object.keys(SYSTEM_SETTING_DEFINITIONS).length} system setting(s).`,
  );
}

seedSystemSettings()
  .catch((error) => {
    console.error("Failed to seed system settings:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

