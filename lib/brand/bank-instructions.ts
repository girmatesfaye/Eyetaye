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
    accountName: process.env.KLIPET_BANK_ACCOUNT_NAME?.trim() || "Eyetaye Technologies PLC",
    accountNumber: process.env.KLIPET_BANK_ACCOUNT_NUMBER?.trim() || "1000-0000-0000-0",
    branch: process.env.KLIPET_BANK_BRANCH?.trim() || "Addis Ababa Main Branch",
    currency: "ETB",
    instructions:
      process.env.KLIPET_BANK_INSTRUCTIONS?.trim() ||
      "Transfer the requested ETB amount and include the unique funding reference shown on the request in the bank transfer narration or remark.",
  };
}

