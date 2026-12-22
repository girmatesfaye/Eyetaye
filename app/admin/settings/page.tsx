// Admin Server Component page displaying runtime system settings and feature toggles.
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { SYSTEM_SETTING_DEFINITIONS } from "@/lib/system-settings";
import {
  SystemSettingsView,
  type AdminSettingItem,
} from "@/components/admin/system-settings-view";
import { TelegramLinkCard } from "@/components/settings/telegram-link-card";

// Opts out of Next.js 16 static prerendering so live SystemSetting values load on each request.
export const instant = false;

// Loads all registered syscodes merged with live database values for the admin settings console.
export default async function AdminSettingsPage() {
  const session = await getSession();
  const adminUser = session
    ? await prisma.user.findUnique({
        where: { id: session.userId },
        select: { telegramChatId: true, telegramUsername: true },
      })
    : null;

  let rows: Array<{
    syscode: string;
    description: string;
    value: string;
    updatedById: string | null;
    updatedAt: Date;
  }> = [];

  try {
    rows = await prisma.systemSetting.findMany({
      select: {
        syscode: true,
        description: true,
        value: true,
        updatedById: true,
        updatedAt: true,
      },
    });
  } catch {
    rows = [];
  }

  const rowByCode = new Map(rows.map((r) => [r.syscode, r]));
  const initialSettings: AdminSettingItem[] = Object.values(
    SYSTEM_SETTING_DEFINITIONS,
  ).map((def) => {
    const existing = rowByCode.get(def.syscode);
    return {
      syscode: def.syscode,
      description: existing?.description ?? def.description,
      value: existing?.value ?? def.defaultValue,
      updatedById: existing?.updatedById ?? null,
      updatedAt: existing?.updatedAt?.toISOString() ?? null,
    };
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold text-copy-primary">
          System Settings
        </h1>
      </div>
      <TelegramLinkCard
        title="Admin Telegram Alerts"
        description="Get instant notifications for new clip submissions, creator appeals, and leftover campaign balances."
        initialConnected={Boolean(adminUser?.telegramChatId)}
        initialUsername={adminUser?.telegramUsername ?? null}
      />
      <SystemSettingsView initialSettings={initialSettings} />
    </div>
  );
}

