import "server-only";

import { SignJWT, jwtVerify } from "jose";
import type { UserRole } from "@prisma/client";

export interface SessionPayload {
  userId: string;
  role: UserRole;
  twoFactorVerified: boolean;
}

const COOKIE_NAME = "klipet_session";

function getSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters.");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecret());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecret(), { algorithms: ["HS256"] });
    if (
      typeof payload.userId !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.twoFactorVerified !== "boolean"
    ) {
      return null;
    }
    if (!["CREATOR", "BRAND", "ADMIN"].includes(payload.role)) return null;

    return {
      userId: payload.userId,
      role: payload.role as UserRole,
      twoFactorVerified: payload.twoFactorVerified,
    };
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    name: COOKIE_NAME,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  };
}

export { COOKIE_NAME };
