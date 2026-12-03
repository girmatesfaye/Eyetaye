// Central runtime system-setting registry, cached DB reader, and safe default-"0" feature-flag helpers.
import { prisma } from "@/lib/prisma";

// Registry of all supported runtime syscodes with their descriptions and safe default values.
export const SYSTEM_SETTING_DEFINITIONS = {
  JAMI_BRAND_CHECKOUT_ENABLED: {
    syscode: "JAMI_BRAND_CHECKOUT_ENABLED",
    defaultValue: "0",
    description:
      "When 1, approved unfunded brand campaigns can pay online via JamiDev (Telebirr, M-PESA, CBE Birr). When 0, only manual bank transfer is shown.",
  },
} as const;

// Type-safe map of syscode constants so callers never pass raw magic strings.
export const SYSCODES = {
  JAMI_BRAND_CHECKOUT_ENABLED: "JAMI_BRAND_CHECKOUT_ENABLED",
} as const;

export type Syscode = (typeof SYSCODES)[keyof typeof SYSCODES];

const CACHE_TTL_MS = 45_000;

interface CachedSettings {
  values: Map<string, string>;
  expiresAt: number;
}

let settingsCache: CachedSettings | null = null;

// Clears the in-memory settings cache immediately after an admin updates a setting.
export function invalidateSettingsCache(): void {
  settingsCache = null;
}

// Loads all system settings into the short-lived in-memory cache with safe fallback on DB errors.
async function loadCachedSettingsMap(): Promise<Map<string, string>> {
  const now = Date.now();
  if (settingsCache && settingsCache.expiresAt > now) {
    return settingsCache.values;
  }

  try {
    const rows = await prisma.systemSetting.findMany({
      select: { syscode: true, value: true },
    });
    const nextMap = new Map<string, string>();
    for (const row of rows) {
      nextMap.set(row.syscode, row.value);
    }
    settingsCache = { values: nextMap, expiresAt: now + CACHE_TTL_MS };
    return nextMap;
  } catch {
    return new Map<string, string>();
  }
}

// Returns the raw string value for a syscode, falling back to its registry default ("0") if missing.
export async function getSettingValue(
  syscode: Syscode,
  fallback?: string,
): Promise<string> {
  const defaultVal =
    fallback ?? SYSTEM_SETTING_DEFINITIONS[syscode]?.defaultValue ?? "0";
  const map = await loadCachedSettingsMap();
  return map.get(syscode) ?? defaultVal;
}

// Returns true only when the given syscode is explicitly configured to "1".
export async function isFeatureEnabled(syscode: Syscode): Promise<boolean> {
  const value = await getSettingValue(syscode, "0");
  return value === "1";
}

// Batch-fetches a typed record of syscode values in a single cached lookup.
export async function getSettingsMap(
  syscodes: readonly Syscode[],
): Promise<Record<Syscode, string>> {
  const map = await loadCachedSettingsMap();
  const result = {} as Record<Syscode, string>;
  for (const code of syscodes) {
    result[code] =
      map.get(code) ?? SYSTEM_SETTING_DEFINITIONS[code]?.defaultValue ?? "0";
  }
  return result;
}

