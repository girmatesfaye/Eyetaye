import { z } from "zod";

export const MIN_WITHDRAWAL_SANTIM = 20_000; // 200 ETB

export const PAYOUT_PROVIDERS = ["TELEBIRR", "MPESA", "BANK"] as const;
export type PayoutProviderValue = (typeof PAYOUT_PROVIDERS)[number];

export const PAYOUT_PROVIDER_LABELS: Record<PayoutProviderValue, string> = {
  TELEBIRR: "Telebirr",
  MPESA: "M-PESA",
  BANK: "Bank Transfer",
};

/** Common Ethiopian bank codes compatible with Chapa transfers. */
export const ETHIOPIAN_BANKS = [
  { code: "946", name: "Commercial Bank of Ethiopia (CBE)" },
  { code: "855", name: "Telebirr" },
  { code: "880", name: "Dashen Bank" },
  { code: "656", name: "Awash Bank" },
  { code: "347", name: "Bank of Abyssinia" },
  { code: "571", name: "CBE Birr" },
  { code: "128", name: "Wegagen Bank" },
  { code: "979", name: "Zemen Bank" },
  { code: "301", name: "Hibret Bank" },
  { code: "534", name: "Nib International Bank" },
  { code: "893", name: "Cooperative Bank of Oromia (COOP)" },
] as const;

/**
 * Normalizes an Ethiopian mobile number (09..., 07..., 2519..., +2519...)
 * to E.164 format (+2519XXXXXXXX or +2517XXXXXXXX). Returns null if invalid.
 */
export function normalizeEthiopianPhone(raw: string): string | null {
  const digits = raw.trim().replaceAll(/[\s\-()]/g, "");
  if (/^\+251[79]\d{8}$/.test(digits)) return digits;
  if (/^251[79]\d{8}$/.test(digits)) return `+${digits}`;
  if (/^0[79]\d{8}$/.test(digits)) return `+251${digits.slice(1)}`;
  if (/^[79]\d{8}$/.test(digits)) return `+251${digits}`;
  return null;
}

/**
 * Normalizes a bank account number (digits only, 8–24 characters).
 */
export function normalizeBankAccount(raw: string): string | null {
  const digits = raw.trim().replaceAll(/[\s\-]/g, "");
  if (!/^\d{8,24}$/.test(digits)) return null;
  return digits;
}

/**
 * Masks an account number or phone number for UI display (keeps last 4 digits).
 */
export function maskAccountNumber(accountNumber: string): string {
  const trimmed = accountNumber.trim();
  if (trimmed.length <= 4) return trimmed;
  const tail = trimmed.slice(-4);
  return `••••${tail}`;
}

export const createPayoutMethodSchema = z
  .object({
    provider: z.enum(PAYOUT_PROVIDERS),
    accountName: z
      .string()
      .trim()
      .min(2, "Enter the account holder name.")
      .max(120, "Account name is too long."),
    accountNumber: z
      .string()
      .trim()
      .min(8, "Enter a valid phone or account number.")
      .max(32, "Account number is too long."),
    bankCode: z.string().trim().max(20).optional().nullable(),
    label: z.string().trim().max(60).optional().nullable(),
    isDefault: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.provider === "BANK") {
      if (!normalizeBankAccount(data.accountNumber)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["accountNumber"],
          message: "Enter a valid bank account number (8–24 digits).",
        });
      }
      if (!data.bankCode || data.bankCode.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["bankCode"],
          message: "Select a bank.",
        });
      }
    } else if (!normalizeEthiopianPhone(data.accountNumber)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["accountNumber"],
        message: "Enter a valid Ethiopian phone number (e.g. 0912345678).",
      });
    }
  });

export const updatePayoutMethodSchema = z.object({
  label: z.string().trim().max(60).optional().nullable(),
  isDefault: z.boolean().optional(),
});

export const withdrawRequestSchema = z.object({
  payoutMethodId: z.string().cuid("Select a valid payout method."),
  amountSantim: z
    .number()
    .int("Amount must be a whole number of santim.")
    .min(MIN_WITHDRAWAL_SANTIM, "Minimum withdrawal is 200 ETB."),
});

