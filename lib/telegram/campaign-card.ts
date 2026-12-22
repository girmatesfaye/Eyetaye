import { formatEtb } from "../utils";
import {
  getTelegramAppUrl,
  resolveTelegramPhotoUrl,
  sendTelegramMessage,
  sendTelegramPhoto,
  type TelegramInlineButton,
  type TelegramSendResult,
} from "./client";
import { escapeTelegramHtml } from "./escape-html";

export interface TelegramCampaignCardData {
  id: string;
  title: string;
  brief: string;
  coverImageUrl?: string | null;
  fundingMode: "PREPAID" | "UNFUNDED";
  perksSummary?: string | null;
  cpmSantim?: number | null;
  flatFeeSantim: number;
  minViews: number;
  platforms?: string[];
  endsAt?: Date | string | null;
  brand: { name: string };
}

export type TelegramCampaignCardVariant = "new" | "browse" | "low-budget";

const PHOTO_CAPTION_LIMIT = 1024;
const MESSAGE_TEXT_LIMIT = 4096;

const HEADER_BY_VARIANT: Record<TelegramCampaignCardVariant, string> = {
  new: "🔥 <b>NEW LIVE CAMPAIGN</b>",
  browse: "🎬 <b>LIVE CAMPAIGN</b>",
  "low-budget": "⚡ <b>LAST CHANCE — UNDER 20% BUDGET LEFT</b>",
};

function formatPlatformLabel(platform: string): string {
  switch (platform.toUpperCase()) {
    case "TIKTOK":
      return "TikTok";
    case "YOUTUBE":
      return "YouTube";
    case "INSTAGRAM":
      return "Instagram";
    default:
      return platform;
  }
}

function formatDeadline(endsAt: Date | string | null | undefined): string | null {
  if (!endsAt) return null;
  const date = endsAt instanceof Date ? endsAt : new Date(endsAt);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Africa/Addis_Ababa",
  });
}

export function formatCampaignRate(campaign: Pick<
  TelegramCampaignCardData,
  "fundingMode" | "perksSummary" | "cpmSantim" | "flatFeeSantim"
>): string {
  if (campaign.fundingMode === "UNFUNDED") {
    const perks = campaign.perksSummary?.trim();
    return perks
      ? `🎉 Community · Just for Love — ${escapeTelegramHtml(perks)}`
      : "🎉 Community · Just for Love (Unpaid community campaign)";
  }
  if (campaign.cpmSantim && campaign.cpmSantim > 0) {
    return `💰 Earn <b>${escapeTelegramHtml(formatEtb(campaign.cpmSantim))}</b> per 1,000 verified views`;
  }
  if (campaign.flatFeeSantim > 0) {
    return `💰 Flat fee <b>${escapeTelegramHtml(formatEtb(campaign.flatFeeSantim))}</b> per approved post`;
  }
  return "💰 Reward details available on the campaign page";
}

function trimOnWordBoundary(text: string, maxLength: number): string {
  if (maxLength <= 0) return "";
  const normalized = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (normalized.length <= maxLength) return normalized;
  if (maxLength <= 1) return "…";
  const slice = normalized.slice(0, maxLength - 1);
  const lastSpace = Math.max(slice.lastIndexOf(" "), slice.lastIndexOf("\n"));
  const cutoff = lastSpace > Math.floor(maxLength * 0.6) ? lastSpace : slice.length;
  return `${slice.slice(0, cutoff).trimEnd()}…`;
}

function buildHtmlCard(
  campaign: TelegramCampaignCardData,
  variant: TelegramCampaignCardVariant,
  maxLength: number,
): string {
  const header = HEADER_BY_VARIANT[variant];
  const titleLine = `<b>${escapeTelegramHtml(campaign.title)}</b>\nby <b>${escapeTelegramHtml(campaign.brand.name)}</b>`;
  const rateLine = formatCampaignRate(campaign);

  const metaParts: string[] = [];
  if (campaign.platforms && campaign.platforms.length > 0) {
    metaParts.push(`📱 ${campaign.platforms.map(formatPlatformLabel).join(" · ")}`);
  }
  if (campaign.minViews > 0) {
    metaParts.push(`👀 Min ${campaign.minViews.toLocaleString("en-ET")} views`);
  }
  const deadline = formatDeadline(campaign.endsAt);
  if (deadline) {
    metaParts.push(`⏳ Ends ${deadline}`);
  }
  const metaBlock = metaParts.length > 0 ? metaParts.join("\n") : "";

  const footer = [rateLine, metaBlock].filter(Boolean).join("\n");
  const staticParts = `${header}\n\n${titleLine}\n\n\n\n${footer}`;
  const remainingForRawBrief = Math.max(0, maxLength - staticParts.length - 16);

  // Reserve a small buffer because HTML escaping can expand characters (&, <, >, ").
  let rawBriefLimit = Math.min(campaign.brief.trim().length, remainingForRawBrief);
  let briefHtml = "";
  while (rawBriefLimit > 20) {
    const candidate = escapeTelegramHtml(trimOnWordBoundary(campaign.brief, rawBriefLimit));
    const candidateTotal = `${header}\n\n${titleLine}\n\n${candidate}\n\n${footer}`.length;
    if (candidateTotal <= maxLength) {
      briefHtml = candidate;
      break;
    }
    rawBriefLimit = Math.floor(rawBriefLimit * 0.8);
  }

  const sections = [header, titleLine, briefHtml, footer].filter(Boolean);
  return sections.join("\n\n").slice(0, maxLength);
}

export function buildCampaignCard(
  campaign: TelegramCampaignCardData,
  variant: TelegramCampaignCardVariant = "new",
): {
  photoUrl: string | null;
  caption: string;
  text: string;
  buttons: TelegramInlineButton[];
} {
  const appUrl = getTelegramAppUrl();
  const campaignUrl = `${appUrl}/campaigns/${encodeURIComponent(campaign.id)}`;
  const buttons: TelegramInlineButton[] = [{ text: "View Campaign", url: campaignUrl }];

  return {
    photoUrl: resolveTelegramPhotoUrl(campaign.coverImageUrl),
    caption: buildHtmlCard(campaign, variant, PHOTO_CAPTION_LIMIT),
    text: buildHtmlCard(campaign, variant, MESSAGE_TEXT_LIMIT),
    buttons,
  };
}

export async function sendTelegramCampaignCard(
  chatId: string,
  campaign: TelegramCampaignCardData,
  variant: TelegramCampaignCardVariant = "new",
): Promise<TelegramSendResult> {
  const card = buildCampaignCard(campaign, variant);

  if (card.photoUrl) {
    const photoResult = await sendTelegramPhoto(chatId, card.photoUrl, card.caption, card.buttons);
    if (photoResult.ok || photoResult.blocked || photoResult.retryAfterSeconds) {
      return photoResult;
    }
    // Photo failed (e.g., unreachable URL or unsupported image format) — fall back to text card.
  }

  return sendTelegramMessage(chatId, card.text, card.buttons);
}

