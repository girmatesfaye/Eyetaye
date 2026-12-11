export type SocialPlatform = "tiktok" | "instagram" | "youtube" | "facebook";

export interface HeroVideoCardData {
  id: string;
  platform: SocialPlatform;
  platformLabel: string;
  handle: string;
  title: string;
  duration: string;
  viewsLabel: string;
  size: "lg" | "md" | "sm";
  /** Optional local or remote video URL; falls back cleanly to animated poster treatment */
  videoSrc?: string;
  /** Visual accent palette for placeholder treatment */
  accentFrom: string;
  accentTo: string;
  /** Desktop positioning slot */
  slotClass: string;
  /** Whether to show on tablet (reduced card count) */
  showOnTablet?: boolean;
  /** Whether to show on mobile (compact composition) */
  showOnMobile?: boolean;
}

export interface HeroStatCardData {
  id: string;
  kind: "views" | "earnings" | "likes" | "completed" | "rewards";
  title: string;
  subtitle: string;
  numericTarget?: number;
  prefix?: string;
  suffix?: string;
  badgeText?: string;
  slotClass: string;
  showOnTablet?: boolean;
  showOnMobile?: boolean;
}

export const HERO_VIDEO_CARDS: HeroVideoCardData[] = [
  {
    id: "tiktok-clip",
    platform: "tiktok",
    platformLabel: "TikTok",
    handle: "@abebe.edits",
    title: "Addis Sound Cut",
    duration: "0:24",
    viewsLabel: "98K views",
    size: "lg",
    accentFrom: "#023047",
    accentTo: "#219EBC",
    slotClass: "kh-card-tiktok",
    showOnTablet: true,
    showOnMobile: true,
  },
  {
    id: "facebook-reel",
    platform: "facebook",
    platformLabel: "FB Reels",
    handle: "@hana.media",
    title: "Cinema Teaser",
    duration: "0:15",
    viewsLabel: "36K views",
    size: "sm",
    accentFrom: "#023047",
    accentTo: "#FFB703",
    slotClass: "kh-card-facebook",
    showOnTablet: false,
    showOnMobile: false,
  },
  {
    id: "youtube-short",
    platform: "youtube",
    platformLabel: "Shorts",
    handle: "@dawit.clips",
    title: "Gaming Highlight",
    duration: "0:31",
    viewsLabel: "52K views",
    size: "sm",
    accentFrom: "#0A0A0C",
    accentTo: "#023047",
    slotClass: "kh-card-youtube",
    showOnTablet: false,
    showOnMobile: false,
  },
  {
    id: "instagram-reel",
    platform: "instagram",
    platformLabel: "Reels",
    handle: "@selam.visuals",
    title: "Buna & Beats",
    duration: "0:18",
    viewsLabel: "64K views",
    size: "md",
    accentFrom: "#023047",
    accentTo: "#219EBC",
    slotClass: "kh-card-instagram",
    showOnTablet: true,
    showOnMobile: true,
  },
];

export const HERO_STAT_CARDS: HeroStatCardData[] = [
  {
    id: "verified-views",
    kind: "views",
    title: "verified views",
    subtitle: "Platform-checked reach",
    numericTarget: 250,
    suffix: "K",
    badgeText: "Illustrative",
    slotClass: "kh-stat-views",
    showOnTablet: true,
    showOnMobile: true,
  },
  {
    id: "etb-earned",
    kind: "earnings",
    title: "earned",
    subtitle: "Settled to creator wallet",
    numericTarget: 4500,
    prefix: "ETB ",
    badgeText: "Telebirr ready",
    slotClass: "kh-stat-earned",
    showOnTablet: true,
    showOnMobile: true,
  },
  {
    id: "likes-count",
    kind: "likes",
    title: "likes",
    subtitle: "Organic audience engagement",
    numericTarget: 12,
    suffix: "K",
    slotClass: "kh-stat-likes",
    showOnTablet: true,
    showOnMobile: false,
  },
  {
    id: "campaign-completed",
    kind: "completed",
    title: "Campaign completed",
    subtitle: "Mesob Sessions · Settled",
    slotClass: "kh-stat-completed",
    showOnTablet: false,
    showOnMobile: false,
  },
  {
    id: "creator-rewards",
    kind: "rewards",
    title: "Creator rewards",
    subtitle: "Performance bonus unlocked",
    slotClass: "kh-stat-rewards",
    showOnTablet: false,
    showOnMobile: false,
  },
];

