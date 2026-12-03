// Admin API endpoint to list all registered system settings with their live database values.
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/http";
import { prisma } from "@/lib/prisma";
import { SYSTEM_SETTING_DEFINITIONS } from "@/lib/system-settings";

// Returns all registered system settings merged with their current database values and timestamps.
export async function GET() {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const rows = await prisma.systemSetting.findMany({
    select: {
      syscode: true,
      description: true,
      value: true,
      updatedById: true,
      updatedAt: true,
    },
  });

  const rowByCode = new Map(rows.map((r) => [r.syscode, r]));
  const settings = Object.values(SYSTEM_SETTING_DEFINITIONS).map((def) => {
    const existing = rowByCode.get(def.syscode);
    return {
      syscode: def.syscode,
      description: existing?.description ?? def.description,
      value: existing?.value ?? def.defaultValue,
      updatedById: existing?.updatedById ?? null,
      updatedAt: existing?.updatedAt?.toISOString() ?? null,
    };
  });

  return NextResponse.json({ settings });
}

