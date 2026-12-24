import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { COOKIE_NAME, verifySession, type SessionPayload } from "./session";

export const getSession = cache(async (): Promise<SessionPayload | null> => {
  const cookieStore = await cookies();
  const payload = await verifySession(cookieStore.get(COOKIE_NAME)?.value);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { role: true, isBanned: true },
  });
  if (!user || user.isBanned) return null;

  return {
    userId: payload.userId,
    role: user.role,
    twoFactorVerified: payload.twoFactorVerified,
  };
});
