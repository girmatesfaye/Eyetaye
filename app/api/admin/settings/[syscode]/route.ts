// Admin API endpoint to toggle or update a registered system setting and invalidate the cache.
import { NextResponse } from "next/server";
import { z } from "zod";
import { parseJsonRequest, requireAdminApi } from "@/lib/admin/http";
import { prisma } from "@/lib/prisma";
import {
  invalidateSettingsCache,
  isValidSettingValue,
  SYSTEM_SETTING_DEFINITIONS,
  type Syscode,
} from "@/lib/system-settings";

const updateSettingSchema = z.object({
  value: z.string().trim().min(1),
});

// Updates a registered system setting's value, records the admin audit ID, and clears cache.
export async function PATCH(
  request: Request,
  context: { params: Promise<{ syscode: string }> },
) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const { syscode } = await context.params;
  const definition =
    SYSTEM_SETTING_DEFINITIONS[syscode as Syscode] ?? undefined;
  if (!definition) {
    return NextResponse.json(
      { error: "Unknown system setting code." },
      { status: 404 },
    );
  }

  const parsed = await parseJsonRequest(request, updateSettingSchema);
  if (!parsed.success) return parsed.response;

  if (!isValidSettingValue(definition.syscode, parsed.data.value)) {
    return NextResponse.json(
      {
        error: `Invalid value for ${definition.syscode}. Allowed values: ${definition.allowedValues.join(", ")}.`,
      },
      { status: 400 },
    );
  }

  const updated = await prisma.systemSetting.upsert({
    where: { syscode: definition.syscode },
    create: {
      syscode: definition.syscode,
      description: definition.description,
      value: parsed.data.value,
      updatedById: auth.session.userId,
    },
    update: {
      value: parsed.data.value,
      description: definition.description,
      updatedById: auth.session.userId,
    },
    select: {
      syscode: true,
      description: true,
      value: true,
      updatedById: true,
      updatedAt: true,
    },
  });

  invalidateSettingsCache();

  return NextResponse.json({
    setting: {
      ...updated,
      updatedAt: updated.updatedAt.toISOString(),
    },
  });
}

