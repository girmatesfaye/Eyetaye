import "server-only";

import { prisma } from "@/lib/prisma";

export async function isRateLimited(key: string, limit = 5, windowMs = 15 * 60 * 1000): Promise<boolean> {
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMs);

  const count = await prisma.$transaction(
    async (tx) => {
      const entry = await tx.rateLimitEntry.findUnique({ where: { key } });
      if (!entry || entry.resetAt <= now) {
        await tx.rateLimitEntry.upsert({
          where: { key },
          create: { key, count: 1, resetAt },
          update: { count: 1, resetAt },
        });
        return 1;
      }

      const updated = await tx.rateLimitEntry.update({
        where: { key },
        data: { count: { increment: 1 } },
        select: { count: true },
      });
      return updated.count;
    },
    { isolationLevel: "Serializable" }
  );

  return count > limit;
}

export async function cleanupRateLimits(): Promise<void> {
  await prisma.rateLimitEntry.deleteMany({ where: { resetAt: { lt: new Date() } } });
}
