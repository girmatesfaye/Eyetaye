// Pure client-safe helpers for manual bank transfer channels, transaction ID normalization, and bank receipt portal links.

// Supported Ethiopian bank and mobile-money channels for manual campaign funding transfers.
export const TRANSFER_CHANNELS = [
  { value: "CBE", label: "Commercial Bank of Ethiopia (CBE)" },
  { value: "TELEBIRR", label: "Telebirr" },
  { value: "BOA", label: "Bank of Abyssinia (BoA)" },
  { value: "DASHEN", label: "Dashen Bank" },
  { value: "AWASH", label: "Awash Bank" },
  { value: "OTHER", label: "Other Ethiopian Bank" },
] as const;

export type TransferChannel = (typeof TRANSFER_CHANNELS)[number]["value"];

// Verification methods recorded when an admin confirms a manual transfer proof.
export const VERIFICATION_METHODS = [
  { value: "BANK_RECEIPT_PORTAL", label: "Official Bank Receipt Portal / QR" },
  { value: "BANK_STATEMENT", label: "Bank Statement / Credit Alert" },
  { value: "MANUAL_CHECK", label: "Manual Bank App Check" },
] as const;

export type VerificationMethod = (typeof VERIFICATION_METHODS)[number]["value"];

// Normalizes a bank transaction or FT reference ID by trimming whitespace and uppercasing for uniqueness checks.
export function normalizeBankTransactionId(raw: string): string {
  return raw.trim().replace(/\s+/g, "").toUpperCase();
}

// Returns a human-readable label for a stored transfer channel code.
export function formatTransferChannelLabel(channel: string): string {
  const match = TRANSFER_CHANNELS.find((item) => item.value === channel);
  return match ? match.label : channel;
}

// Builds a 1-click official bank receipt lookup URL for supported channels (CBE and Telebirr) when available.
export function buildBankReceiptLookupUrl(
  channel: string,
  bankTransactionId: string,
  receiverAccountNumber?: string | null,
): string | null {
  const normalizedId = normalizeBankTransactionId(bankTransactionId);
  if (!normalizedId) return null;

  if (channel === "TELEBIRR") {
    return `https://transactioninfo.ethiotelecom.et/receipt/${encodeURIComponent(normalizedId)}`;
  }

  if (channel === "CBE") {
    const digitsOnly = (receiverAccountNumber ?? "").replace(/\D/g, "");
    if (digitsOnly.length >= 8) {
      const suffix = digitsOnly.slice(-8);
      return `https://apps.cbe.com.et:100/?id=${encodeURIComponent(`${normalizedId}${suffix}`)}`;
    }
    return "https://apps.cbe.com.et:100/";
  }

  return null;
}

// Checks whether a submitted proof URL uses a safe HTTP or HTTPS scheme.
export function isSafeHttpUrl(raw: string | null | undefined): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
