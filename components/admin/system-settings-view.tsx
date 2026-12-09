// Client view for listing and toggling runtime SystemSetting feature flags in the admin console.
"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  SYSCODES,
  VALID_BRAND_SERVICE_FEE_PERCENTS,
} from "@/lib/system-settings-shared";

export interface AdminSettingItem {
  syscode: string;
  description: string;
  value: string;
  updatedById: string | null;
  updatedAt: string | null;
}

// Renders each registered syscode with its live toggle button and sends PATCH updates on click.
export function SystemSettingsView({
  initialSettings,
}: {
  initialSettings: AdminSettingItem[];
}) {
  const [settings, setSettings] = useState<AdminSettingItem[]>(initialSettings);
  const [savingCode, setSavingCode] = useState<string | null>(null);

  // Sends a PATCH update for any registered setting value and updates local state.
  async function updateSettingValue(item: AdminSettingItem, nextValue: string) {
    if (nextValue === item.value) return;
    setSavingCode(item.syscode);

    try {
      const response = await fetch(`/api/admin/settings/${item.syscode}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value: nextValue }),
      });

      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        setting?: AdminSettingItem;
      } | null;

      if (!response.ok || !payload?.setting) {
        toast.error(payload?.error ?? "Failed to update setting.");
        return;
      }

      setSettings((prev) =>
        prev.map((row) =>
          row.syscode === item.syscode ? payload.setting! : row,
        ),
      );

      if (item.syscode === SYSCODES.BRAND_SERVICE_FEE_PERCENT) {
        toast.success(`${item.syscode} set to ${nextValue}%.`);
      } else {
        toast.success(
          `${item.syscode} set to ${nextValue === "1" ? "ON (1)" : "OFF (0)"}.`,
        );
      }
    } catch {
      toast.error("Network error while updating setting.");
    } finally {
      setSavingCode(null);
    }
  }

  return (
    <div className="space-y-4">
      {settings.map((item) => {
        const isFeeRate = item.syscode === SYSCODES.BRAND_SERVICE_FEE_PERCENT;
        const isEnabled = item.value === "1";
        const isSaving = savingCode === item.syscode;
        const badgeLabel = isFeeRate
          ? `${item.value}%`
          : isEnabled
            ? "ON (1)"
            : "OFF (0)";
        const isHighlighted = isFeeRate ? item.value !== "0" : isEnabled;

        return (
          <div
            key={item.syscode}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-surface-border bg-surface p-5 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <code className="rounded-md bg-subtle px-2 py-0.5 text-sm font-semibold text-copy-primary">
                  {item.syscode}
                </code>
                <span
                  className={
                    isHighlighted
                      ? "rounded-full bg-brand-dim px-2.5 py-0.5 text-xs font-semibold text-brand"
                      : "rounded-full bg-subtle px-2.5 py-0.5 text-xs font-semibold text-copy-muted"
                  }
                >
                  {badgeLabel}
                </span>
              </div>
              <p className="text-sm text-copy-secondary">{item.description}</p>
              {item.updatedAt ? (
                <p className="text-xs text-copy-muted">
                  Last updated: {new Date(item.updatedAt).toLocaleString()}
                </p>
              ) : (
                <p className="text-xs text-copy-muted">
                  Not yet saved in database (using safe default{" "}
                  {isFeeRate ? "0%" : "0"}).
                </p>
              )}
            </div>

            {isFeeRate ? (
              <div
                className="flex shrink-0 items-center gap-1.5"
                role="group"
                aria-label="Brand service fee rate"
              >
                {VALID_BRAND_SERVICE_FEE_PERCENTS.map((rate) => {
                  const isActive = item.value === rate;
                  return (
                    <Button
                      key={rate}
                      type="button"
                      size="sm"
                      variant={isActive ? "default" : "outline"}
                      disabled={isSaving}
                      onClick={() => updateSettingValue(item, rate)}
                    >
                      {rate}%
                    </Button>
                  );
                })}
              </div>
            ) : (
              <Button
                type="button"
                variant={isEnabled ? "outline" : "default"}
                disabled={isSaving}
                onClick={() =>
                  updateSettingValue(item, isEnabled ? "0" : "1")
                }
                className="shrink-0"
              >
                {isSaving
                  ? "Saving..."
                  : isEnabled
                    ? "Turn OFF (0)"
                    : "Turn ON (1)"}
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}

