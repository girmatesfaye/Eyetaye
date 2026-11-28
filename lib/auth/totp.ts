import { Secret, TOTP } from "otpauth";

export function createAdminTotpSecret(): string {
  return new Secret({ size: 20 }).base32;
}

export function verifyAdminTotp(secret: string, code: string): boolean {
  const totp = new TOTP({ secret, digits: 6, period: 30, issuer: "KlipET" });
  return totp.validate({ token: code, window: 1 }) !== null;
}

export function createTotpUri(secret: string, accountName: string): string {
  const totp = new TOTP({ secret, digits: 6, period: 30, issuer: "KlipET", label: accountName });
  return totp.toString();
}
