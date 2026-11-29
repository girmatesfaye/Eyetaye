import "server-only";

import { Prisma, type SocialPlatform } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { socialStatsClients } from "@/lib/social/stats";

export class SubmissionError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function parsePlatform(postUrl: string) {
  let url: URL;
  try {
    url = new URL(postUrl);
  } catch {
    throw new SubmissionError("Enter a valid public post URL.", 400);
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new SubmissionError("Post URLs must use HTTP or HTTPS.", 400);
  }

  const hostname = url.hostname.toLowerCase();
  let platform: SocialPlatform;
  if (hostname === "tiktok.com" || hostname.endsWith(".tiktok.com")) platform = "TIKTOK";
  else if (hostname === "instagram.com" || hostname.endsWith(".instagram.com")) platform = "INSTAGRAM";
  else if (hostname === "youtube.com" || hostname.endsWith(".youtube.com") || hostname === "youtu.be") platform = "YOUTUBE";
  else throw new SubmissionError("Use a TikTok, Instagram Reel, or YouTube Short URL.", 400);

  const postId = socialStatsClients[platform].parsePostId(postUrl);
  if (!postId) throw new SubmissionError("This URL does not look like a supported post.", 400);
  return { platform, postId };
}

function ethiopianDayStart(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return new Date(`${values.year}-${values.month}-${values.day}T00:00:00+03:00`);
}

export async function createClipSubmission(input: {
  campaignId: string;
  userId: string;
  socialAccountId: string;
  postUrl: string;
}) {
  const { platform, postId } = parsePlatform(input.postUrl);
  const [user, account, campaign] = await Promise.all([
    prisma.user.findUnique({
      where: { id: input.userId },
      select: { isBanned: true, telebirrPhone: true, role: true },
    }),
    prisma.socialAccount.findFirst({
      where: {
        id: input.socialAccountId,
        userId: input.userId,
        platform,
        isActive: true,
      },
    }),
    prisma.campaign.findUnique({
      where: { id: input.campaignId },
      select: { status: true, endsAt: true, budgetSantim: true, spentSantim: true, platforms: true },
    }),
  ]);

  if (!user || user.role !== "CREATOR") throw new SubmissionError("Creator access required.", 403);
  if (user.isBanned) throw new SubmissionError("This creator account cannot submit clips.", 403);
  if (!user.telebirrPhone) throw new SubmissionError("Add a Telebirr phone number to your profile before submitting.", 403);
  if (!account) throw new SubmissionError("Connect and select an active account for this platform.", 403);
  if (!campaign || campaign.status !== "LIVE" || campaign.endsAt <= new Date()) {
    throw new SubmissionError("This campaign is no longer accepting submissions.", 409);
  }
  if (campaign.budgetSantim - campaign.spentSantim <= 0) {
    throw new SubmissionError("This campaign has no remaining budget.", 409);
  }
  if (campaign.platforms.length > 0 && !campaign.platforms.includes(platform)) {
    throw new SubmissionError("This campaign does not accept posts from that platform.", 400);
  }

  let stats;
  try {
    stats = await socialStatsClients[platform].fetchPostStats(account, postId);
  } catch {
    throw new SubmissionError("We could not verify this post. Check that it is public and accessible from your linked account.", 422);
  }

  if (stats.ownerId !== account.platformUserId) {
    throw new SubmissionError("This post belongs to a different social account.", 403);
  }

  const now = new Date();
  const publishedAt = new Date(stats.publishedAt);
  if (!Number.isFinite(publishedAt.getTime()) || publishedAt > now) {
    throw new SubmissionError("The platform did not return a valid post date.", 422);
  }
  if (publishedAt < new Date(now.getTime() - 24 * 60 * 60 * 1000)) {
    throw new SubmissionError("Posts must be published within the last 24 hours.", 422);
  }
  if (!Number.isSafeInteger(stats.views) || stats.views < 0) {
    throw new SubmissionError("The platform returned invalid view statistics.", 422);
  }

  try {
    return await prisma.$transaction(async (transaction) => {
      const [currentUser, currentAccount, campaign, duplicate] = await Promise.all([
        transaction.user.findUnique({ where: { id: input.userId }, select: { role: true, isBanned: true, telebirrPhone: true } }),
        transaction.socialAccount.findFirst({ where: { id: account.id, userId: input.userId, platform, isActive: true }, select: { id: true } }),
        transaction.campaign.findUnique({
          where: { id: input.campaignId },
          select: { status: true, endsAt: true, budgetSantim: true, spentSantim: true, platforms: true, maxSubsPerDay: true },
        }),
        transaction.submission.findFirst({ where: { campaignId: input.campaignId, platformPostId: postId }, select: { id: true } }),
      ]);

      if (!currentUser || currentUser.role !== "CREATOR") throw new SubmissionError("Creator access required.", 403);
      if (currentUser.isBanned) throw new SubmissionError("This creator account cannot submit clips.", 403);
      if (!currentUser.telebirrPhone) throw new SubmissionError("Add a Telebirr phone number to your profile before submitting.", 403);
      if (!currentAccount) throw new SubmissionError("Connect and select an active account for this platform.", 403);
      if (!campaign || campaign.status !== "LIVE" || campaign.endsAt <= now) {
        throw new SubmissionError("This campaign is no longer accepting submissions.", 409);
      }
      if (campaign.budgetSantim - campaign.spentSantim <= 0) {
        throw new SubmissionError("This campaign has no remaining budget.", 409);
      }
      if (campaign.platforms.length > 0 && !campaign.platforms.includes(platform)) {
        throw new SubmissionError("This campaign does not accept posts from that platform.", 400);
      }
      if (duplicate) throw new SubmissionError("This post has already been submitted to this campaign.", 409);

      if (campaign.maxSubsPerDay !== null) {
        const submissionsToday = await transaction.submission.count({
          where: {
            campaignId: input.campaignId,
            userId: input.userId,
            submittedAt: { gte: ethiopianDayStart(now) },
          },
        });
        if (submissionsToday >= campaign.maxSubsPerDay) {
          throw new SubmissionError(`You have reached this campaign's limit of ${campaign.maxSubsPerDay} submissions today.`, 429);
        }
      }

      return transaction.submission.create({
        data: {
          campaignId: input.campaignId,
          userId: input.userId,
          socialAccountId: account.id,
          platform,
          postUrl: input.postUrl,
          platformPostId: postId,
          baselineViews: stats.views,
          status: "PENDING_REVIEW",
          payoutSantim: 0,
        },
        select: { id: true, status: true, baselineViews: true, submittedAt: true },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof SubmissionError) throw error;
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new SubmissionError("This post has already been submitted to this campaign.", 409);
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      throw new SubmissionError("Submission limits changed while processing. Please try again.", 409);
    }
    throw error;
  }
}