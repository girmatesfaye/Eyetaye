// Pure client-safe system-setting definitions, syscodes, and parsers without Prisma imports.

export const VALID_BRAND_SERVICE_FEE_PERCENTS = ["0", "5", "10"] as const;
export type BrandServiceFeePercent = 0 | 5 | 10;

// Registry of all supported runtime syscodes with their descriptions, allowed values, and safe defaults.
export const SYSTEM_SETTING_DEFINITIONS = {
  JAMI_BRAND_CHECKOUT_ENABLED: {
    syscode: "JAMI_BRAND_CHECKOUT_ENABLED",
    defaultValue: "0",
    allowedValues: ["0", "1"] as readonly string[],
    valueType: "boolean" as const,
    description:
      "When 1, approved unfunded brand campaigns can pay online via JamiDev (Telebirr, M-PESA, CBE Birr). When 0, only manual bank transfer is shown.",
  },
  BRAND_SERVICE_FEE_PERCENT: {
    syscode: "BRAND_SERVICE_FEE_PERCENT",
    defaultValue: "0",
    allowedValues: VALID_BRAND_SERVICE_FEE_PERCENTS as readonly string[],
    valueType: "fee_rate" as const,
    description:
      "Brand platform service fee percentage (0, 5, or 10) applied to settled creator payouts for newly submitted, funded, or published campaigns. Never alters previously locked campaigns.",
  },
  // Runtime toggle enabling structured brand transfer proof submission and trusted admin verification.
  TRUSTED_MANUAL_TRANSFER_ENABLED: {
    syscode: "TRUSTED_MANUAL_TRANSFER_ENABLED",
    defaultValue: "0",
    allowedValues: ["0", "1"] as readonly string[],
    valueType: "boolean" as const,
    description:
      "When 1, brands submit unique bank transaction IDs and optional receipt proofs for reusable Brand Credit top-ups, and admins verify or request clarification with audit tracking. When 0, the legacy campaign-specific manual transfer flow applies.",
  },
} as const;

// Type-safe map of syscode constants so callers never pass raw magic strings.
export const SYSCODES = {
  JAMI_BRAND_CHECKOUT_ENABLED: "JAMI_BRAND_CHECKOUT_ENABLED",
  BRAND_SERVICE_FEE_PERCENT: "BRAND_SERVICE_FEE_PERCENT",
  // Syscode for the trusted manual transfer proof & verification workflow.
  TRUSTED_MANUAL_TRANSFER_ENABLED: "TRUSTED_MANUAL_TRANSFER_ENABLED",
} as const;

export type Syscode = (typeof SYSCODES)[keyof typeof SYSCODES];

// Parses a stored BRAND_SERVICE_FEE_PERCENT value, failing closed to 0% on missing or invalid inputs.
export function parseBrandServiceFeePercent(
  raw: string | null | undefined,
): BrandServiceFeePercent {
  if (raw === "10") return 10;
  if (raw === "5") return 5;
  return 0;
}

// Returns true when the supplied string value is valid for the given registered syscode.
export function isValidSettingValue(syscode: Syscode, value: string): boolean {
  return SYSTEM_SETTING_DEFINITIONS[syscode].allowedValues.includes(value);
}

