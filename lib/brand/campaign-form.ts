import type { CampaignType, ModerationMode, SocialPlatform } from "@prisma/client";
import type { CampaignReferenceInput } from "@/lib/campaigns/references";
import { formatEtbInput } from "@/lib/utils";

export interface BrandCampaignFormInitial {
  id?: string;
  title: string;
  brief: string;
  assetsUrl: string;
  exampleVideoUrl: string;
  coverImageUrl: string;
  type: CampaignType;
  fundingMode?: "PREPAID" | "UNFUNDED";
  perksSummary?: string;
  depositVerified?: boolean;
  moderationMode: ModerationMode;
  budgetEtb: string;
  cpmEtb: string;
  flatFeeEtb: string;
  minViews: string;
  capPerPostEtb: string;
  capPerCreatorEtb: string;
  maxSubsPerDay: string;
  categories: string;
  languages: string;
  platforms: SocialPlatform[];
  dosRules: string;
  dontsRules: string;
  requiresBioLink: boolean;
  bioLinkUrl: string;
  references: CampaignReferenceInput[];
  endsAt: string;
  rightsConfirmed: boolean;
}

function toLocalDatetimeInput(date: Date): string {
  const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return adjusted.toISOString().slice(0, 16);
}

export function createEmptyBrandCampaignForm(): BrandCampaignFormInitial {
  return {
    title: "",
    brief: "",
    assetsUrl: "",
    exampleVideoUrl: "",
    coverImageUrl: "",
    type: "CLIPPING",
    moderationMode: "MANUAL",
    budgetEtb: "",
    cpmEtb: "",
    flatFeeEtb: "0",
    minViews: "1000",
    capPerPostEtb: "",
    capPerCreatorEtb: "",
    maxSubsPerDay: "",
    categories: "",
    languages: "Amharic, English",
    platforms: ["TIKTOK", "INSTAGRAM"],
    dosRules: "",
    dontsRules: "",
    requiresBioLink: false,
    bioLinkUrl: "",
    references: [],
    endsAt: toLocalDatetimeInput(new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)),
    rightsConfirmed: false,
  };
}

export function formFromBrandCampaign(campaign: {
  id: string;
  title: string;
  brief: string;
  assetsUrl: string | null;
  exampleVideoUrl?: string | null;
  coverImageUrl: string | null;
  type: CampaignType;
  fundingMode?: "PREPAID" | "UNFUNDED";
  perksSummary?: string | null;
  depositVerified?: boolean;
  moderationMode: ModerationMode;
  budgetSantim: number;
  cpmSantim: number | null;
  flatFeeSantim: number;
  minViews: number;
  capPerPostSantim: number | null;
  capPerCreatorSantim: number | null;
  maxSubsPerDay: number | null;
  categories: string[];
  languages: string[];
  platforms: SocialPlatform[];
  dosRules?: string[];
  dontsRules?: string[];
  requiresBioLink?: boolean;
  bioLinkUrl?: string | null;
  references?: Array<{ label: string; url: string; position?: number }>;
  endsAt: string;
  rightsConfirmedAt: string | null;
}): BrandCampaignFormInitial {
  return {
    id: campaign.id,
    title: campaign.title,
    brief: campaign.brief,
    assetsUrl: campaign.assetsUrl ?? "",
    exampleVideoUrl: campaign.exampleVideoUrl ?? "",
    coverImageUrl: campaign.coverImageUrl ?? "",
    type: campaign.type,
    fundingMode: campaign.fundingMode ?? "PREPAID",
    perksSummary: campaign.perksSummary ?? "",
    depositVerified: Boolean(campaign.depositVerified),
    moderationMode: campaign.moderationMode,
    budgetEtb: formatEtbInput(campaign.budgetSantim),
    cpmEtb: campaign.cpmSantim === null ? "" : formatEtbInput(campaign.cpmSantim),
    flatFeeEtb: formatEtbInput(campaign.flatFeeSantim),
    minViews: String(campaign.minViews),
    capPerPostEtb:
      campaign.capPerPostSantim === null ? "" : formatEtbInput(campaign.capPerPostSantim),
    capPerCreatorEtb:
      campaign.capPerCreatorSantim === null ? "" : formatEtbInput(campaign.capPerCreatorSantim),
    maxSubsPerDay: campaign.maxSubsPerDay === null ? "" : String(campaign.maxSubsPerDay),
    categories: campaign.categories.join(", "),
    languages: campaign.languages.join(", "),
    platforms: campaign.platforms,
    dosRules: (campaign.dosRules ?? []).join("\n"),
    dontsRules: (campaign.dontsRules ?? []).join("\n"),
    requiresBioLink: Boolean(campaign.requiresBioLink),
    bioLinkUrl: campaign.bioLinkUrl ?? "",
    references: (campaign.references ?? []).map((ref) => ({
      label: ref.label,
      url: ref.url,
    })),
    endsAt: toLocalDatetimeInput(new Date(campaign.endsAt)),
    rightsConfirmed: Boolean(campaign.rightsConfirmedAt),
  };
}

