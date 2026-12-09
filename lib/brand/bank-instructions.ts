export interface BankTransferInstructions {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch: string;
  currency: "ETB";
  instructions: string;
}

export function getBankTransferInstructions(): BankTransferInstructions {
  return {
    bankName: process.env.KLIPET_BANK_NAME?.trim() || "Commercial Bank of Ethiopia (CBE)",
    accountName: process.env.KLIPET_BANK_ACCOUNT_NAME?.trim() || "EYETAYE Technologies PLC",
    accountNumber: process.env.KLIPET_BANK_ACCOUNT_NUMBER?.trim() || "1000-0000-0000-0 (Configured via KLIPET_BANK_ACCOUNT_NUMBER)",
    branch: process.env.KLIPET_BANK_BRANCH?.trim() || "Addis Ababa Main Branch",
    currency: "ETB",
    instructions:
      process.env.KLIPET_BANK_INSTRUCTIONS?.trim() ||
      "Transfer the exact campaign budget in ETB and include your campaign deposit reference code in the bank transfer narration/remark.",
  };
}

