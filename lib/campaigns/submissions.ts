import "server-only";

import { Prisma, type SocialPlatform } from "@prisma/client";
import { estimateSubmissionEarningsSantim } from "@/lib/campaigns/live-stats-math";
import { prisma } from "@/lib/prisma";
import { socialStatsClients } from "@/lib/social/stats";
import { notifyAdminNewSubmission, notifyClipApproved } from "@/lib/telegram/notify";

export class SubmissionError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function parsePlatform(postUrl: string) {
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

export interface PreflightCheck {
  key: "format" | "eligibility" | "rules";
  label: string;
  passed: boolean;
  detail: string;
}

export interface SubmissionPreflightResult {
  ready: boolean;
  passedCount: number;
  totalCount: number;
  moderationMode: "MANUAL" | "AUTO";
  checks: PreflightCheck[];
}

function platformFormatLabel(platform: SocialPlatform): string {
  if (platform === "TIKTOK") return "TikTok · video";
  if (platform === "INSTAGRAM") return "Instagram · reel";
  return "YouTube · short";
}

export async function runSubmissionPreflight(input: {
  campaignId: string;
  userId: string;
  postUrl: string;
  socialAccountId?: string;
}): Promise<SubmissionPreflightResult> {
  const now = new Date();

  let parsed: { platform: SocialPlatform; postId: string } | null = null;
  let formatError: string | null = null;
  try {
    parsed = parsePlatform(input.postUrl);
  } catch (error) {
    formatError = error instanceof SubmissionError ? error.message : "Enter a valid post URL.";
  }

  const [user, campaign, accounts] = await Promise.all([
    prisma.user.findUnique({
      where: { id: input.userId },
      select: { isBanned: true, role: true },
    }),
    prisma.campaign.findUnique({
      where: { id: input.campaignId },
      select: {
        status: true,
        endsAt: true,
        fundingMode: true,
        budgetSantim: true,
        spentSantim: true,
        platforms: true,
        maxSubsPerDay: true,
        capPerCreatorSantim: true,
        capPerPostSantim: true,
        cpmSantim: true,
        flatFeeSantim: true,
        minViews: true,
        moderationMode: true,
      },
    }),
    prisma.socialAccount.findMany({
      where: { userId: input.userId, isActive: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const moderationMode = campaign?.moderationMode ?? "MANUAL";

  // 1. Format check
  let formatPassed = Boolean(parsed);
  let formatDetail = parsed ? platformFormatLabel(parsed.platform) : (formatError ?? "Unsupported post URL.");
  if (parsed && campaign && campaign.platforms.length > 0 && !campaign.platforms.includes(parsed.platform)) {
    formatPassed = false;
    formatDetail = `This campaign only accepts ${campaign.platforms.join(", ")} posts.`;
  }

  // 2. Eligibility (ownership + profile) check
  const matchingAccount = parsed
    ? (accounts.find((a) => a.platform === parsed.platform && (!input.socialAccountId || a.id === input.socialAccountId)) ??
      accounts.find((a) => a.platform === parsed.platform))
    : undefined;

  let eligibilityPassed = false;
  let eligibilityDetail = "Link a matching social account to submit.";
  let stats: Awaited<ReturnType<(typeof socialStatsClients)[SocialPlatform]["fetchPostStats"]>> | null = null;

  if (!user || user.role !== "CREATOR") {
    eligibilityDetail = "Creator account required.";
  } else if (user.isBanned) {
    eligibilityDetail = "This creator account is banned from submitting clips.";
  } else if (!parsed) {
    eligibilityDetail = "Enter a valid post URL to verify social account ownership.";
  } else if (!matchingAccount) {
    eligibilityDetail = `No active ${parsed.platform} account linked. Connect one in Profile and resubmit.`;
  } else {
    try {
      stats = await socialStatsClients[parsed.platform].fetchPostStats(matchingAccount, parsed.postId);
      if (stats.ownerId === matchingAccount.platformUserId) {
        eligibilityPassed = true;
        eligibilityDetail = `Verified owner @${matchingAccount.handle}`;
      } else {
        eligibilityDetail = "We couldn't verify ownership of the social account. Link the matching account and resubmit.";
      }
    } catch {
      eligibilityDetail = "Could not verify post ownership via platform API. Ensure the post is public and your account is reconnected.";
    }
  }

  // 3. Campaign rules & 24h window check
  let rulesPassed = false;
  let rulesDetail = "Post must be within 24 hours on an active campaign.";

  if (!campaign || campaign.status !== "LIVE" || campaign.endsAt <= now) {
    rulesDetail = "This campaign is no longer accepting submissions.";
  } else if (campaign.fundingMode !== "UNFUNDED" && campaign.budgetSantim - campaign.spentSantim <= 0) {
    rulesDetail = "This campaign has no remaining budget.";
  } else if (!parsed) {
    rulesDetail = "Enter a valid post URL to check 24-hour window and limits.";
  } else {
    const [duplicate, submissionsToday, creatorSubmissions] = await Promise.all([
      prisma.submission.findFirst({
        where: { campaignId: input.campaignId, platformPostId: parsed.postId },
        select: { id: true },
      }),
      campaign.maxSubsPerDay !== null
        ? prisma.submission.count({
            where: {
              campaignId: input.campaignId,
              userId: input.userId,
              submittedAt: { gte: ethiopianDayStart(now) },
            },
          })
        : Promise.resolve(0),
      campaign.capPerCreatorSantim !== null
        ? prisma.submission.findMany({
            where: {
              campaignId: input.campaignId,
              userId: input.userId,
              status: { in: ["APPROVED", "SETTLED"] },
            },
            select: {
              status: true,
              baselineViews: true,
              latestViews: true,
              finalViews: true,
              payoutSantim: true,
            },
          })
        : Promise.resolve([]),
    ]);

    const creatorEarnedSantim = creatorSubmissions.reduce((sum, sub) => {
      if (sub.status === "SETTLED") return sum + (sub.payoutSantim ?? 0);
      return (
        sum +
        estimateSubmissionEarningsSantim({
          baselineViews: sub.baselineViews,
          latestViews: sub.latestViews,
          minViews: campaign.minViews,
          flatFeeSantim: campaign.flatFeeSantim,
          cpmSantim: campaign.cpmSantim,
          capPerPostSantim: campaign.capPerPostSantim,
        }).estimatedSantim
      );
    }, 0);

    if (duplicate) {
      rulesDetail = "This post has already been submitted to this campaign.";
    } else if (
      campaign.capPerCreatorSantim !== null &&
      creatorEarnedSantim >= campaign.capPerCreatorSantim
    ) {
      rulesDetail = "You have already reached this campaign's max per-creator payout.";
    } else if (campaign.maxSubsPerDay !== null && submissionsToday >= campaign.maxSubsPerDay) {
      rulesDetail = `Daily limit of ${campaign.maxSubsPerDay} submission(s) reached for today.`;
    } else if (!stats) {
      rulesDetail = "Waiting on post verification to confirm the 24-hour publish window.";
    } else {
      const publishedAt = new Date(stats.publishedAt);
      if (!Number.isFinite(publishedAt.getTime()) || publishedAt > now) {
        rulesDetail = "The platform did not return a valid publish date.";
      } else if (publishedAt < new Date(now.getTime() - 24 * 60 * 60 * 1000)) {
        rulesDetail = "Posts must be published within the last 24 hours.";
      } else {
        rulesPassed = true;
        rulesDetail =
          moderationMode === "AUTO"
            ? "Within 24h window · Auto-approves on submit"
            : "Within 24h window · Ready for review";
      }
    }
  }

  const checks: PreflightCheck[] = [
    { key: "format", label: "Format", passed: formatPassed, detail: formatDetail },
    { key: "eligibility", label: "Eligibility", passed: eligibilityPassed, detail: eligibilityDetail },
    { key: "rules", label: "Campaign rules", passed: rulesPassed, detail: rulesDetail },
  ];

  const passedCount = checks.filter((check) => check.passed).length;

  return {
    ready: passedCount === checks.length,
    passedCount,
    totalCount: checks.length,
    moderationMode,
    checks,
  };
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
      select: { isBanned: true, role: true },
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
      select: { status: true, endsAt: true, fundingMode: true, budgetSantim: true, spentSantim: true, platforms: true },
    }),
  ]);

  if (!user || user.role !== "CREATOR") throw new SubmissionError("Creator access required.", 403);
  if (user.isBanned) throw new SubmissionError("This creator account cannot submit clips.", 403);
  if (!account) throw new SubmissionError("Connect and select an active account for this platform.", 403);
  if (!campaign || campaign.status !== "LIVE" || campaign.endsAt <= new Date()) {
    throw new SubmissionError("This campaign is no longer accepting submissions.", 409);
  }
  if (campaign.fundingMode !== "UNFUNDED" && campaign.budgetSantim - campaign.spentSantim <= 0) {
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
    const created = await prisma.$transaction(async (transaction) => {
      const [currentUser, currentAccount, campaign, duplicate] = await Promise.all([
        transaction.user.findUnique({ where: { id: input.userId }, select: { role: true, isBanned: true, telegramChatId: true, alertsEnabled: true } }),
        transaction.socialAccount.findFirst({ where: { id: account.id, userId: input.userId, platform, isActive: true }, select: { id: true } }),
        transaction.campaign.findUnique({
          where: { id: input.campaignId },
          select: { title: true, status: true, endsAt: true, fundingMode: true, budgetSantim: true, spentSantim: true, platforms: true, maxSubsPerDay: true, moderationMode: true },
        }),
        transaction.submission.findFirst({ where: { campaignId: input.campaignId, platformPostId: postId }, select: { id: true } }),
      ]);

      if (!currentUser || currentUser.role !== "CREATOR") throw new SubmissionError("Creator access required.", 403);
      if (currentUser.isBanned) throw new SubmissionError("This creator account cannot submit clips.", 403);
      if (!currentAccount) throw new SubmissionError("Connect and select an active account for this platform.", 403);
      if (!campaign || campaign.status !== "LIVE" || campaign.endsAt <= now) {
        throw new SubmissionError("This campaign is no longer accepting submissions.", 409);
      }
      if (campaign.fundingMode !== "UNFUNDED" && campaign.budgetSantim - campaign.spentSantim <= 0) {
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

      const isAuto = campaign.moderationMode === "AUTO";
      const submission = await transaction.submission.create({
        data: {
          campaignId: input.campaignId,
          userId: input.userId,
          socialAccountId: account.id,
          platform,
          postUrl: input.postUrl,
          platformPostId: postId,
          baselineViews: stats.views,
          status: isAuto ? "APPROVED" : "PENDING_REVIEW",
          approvedAt: isAuto ? now : null,
          payoutSantim: 0,
        },
        select: { id: true, status: true, baselineViews: true, submittedAt: true },
      });

      return {
        submission,
        isAuto,
        telegramChatId: currentUser.telegramChatId,
        alertsEnabled: currentUser.alertsEnabled,
        campaignTitle: campaign.title,
        handle: account.handle,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (created.isAuto && created.alertsEnabled) {
      void notifyClipApproved(created.telegramChatId, created.campaignTitle);
    }
    void notifyAdminNewSubmission({
      campaignTitle: created.campaignTitle,
      handle: created.handle,
      platform,
      autoApproved: created.isAuto,
    });

    return created.submission;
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