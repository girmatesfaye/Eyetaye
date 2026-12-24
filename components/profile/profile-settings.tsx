"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  Save,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { Input } from "@/components/ui/input";
import { CreatorLeaderboard } from "@/components/profile/creator-leaderboard";
import { ThemeToggle } from "@/components/layout/navigation-controls";
import type { CreatorLeaderboardSummary } from "@/lib/profile/leaderboard-math";
import { CONTENT_LANGUAGES, CREATOR_CATEGORIES } from "@/lib/profile/options";
import { cn, formatEtb } from "@/lib/utils";

type SocialAccount = {
  id: string;
  platform: "TIKTOK" | "INSTAGRAM" | "YOUTUBE";
  handle: string;
  isActive: boolean;
};

type CreatorProfile = {
  id: string;
  name: string | null;
  username: string | null;
  email: string | null;
  emailRegistered: boolean;
  languages: string[];
  categories: string[];
  alertsEnabled: boolean;
  campaignAlertsEnabled: boolean;
  telegram: { connected: boolean; username: string | null };
  socialAccounts: SocialAccount[];
};

type ProfileResponse = { profile?: CreatorProfile; error?: string };

const platformMeta: Record<
  SocialAccount["platform"],
  { name: string; hint: string; badgeClass: string }
> = {
  TIKTOK: {
    name: "TikTok",
    hint: "Short-form clips & sound trends",
    badgeClass: "bg-copy-primary text-base",
  },
  INSTAGRAM: {
    name: "Instagram",
    hint: "Professional account required",
    badgeClass: "bg-brand-dim text-brand",
  },
  YOUTUBE: {
    name: "YouTube",
    hint: "Shorts & channel verification",
    badgeClass: "bg-error/15 text-error",
  },
};

function PlatformIcon({ platform }: { platform: SocialAccount["platform"] }) {
  if (platform === "TIKTOK") {
    return (
      <svg viewBox="0 0 24 24" className="size-3.5 fill-current" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.3a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.71a8.21 8.21 0 0 0 4.76 1.52V6.78a4.85 4.85 0 0 1-1-.09z" />
      </svg>
    );
  }
  if (platform === "INSTAGRAM") {
    return (
      <svg viewBox="0 0 24 24" className="size-3.5 fill-none stroke-current" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="size-3.5 fill-current" aria-hidden="true">
      <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.55A3.02 3.02 0 0 0 .5 6.19 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.81 3.02 3.02 0 0 0 2.12 2.14c1.88.55 9.38.55 9.38.55s7.5 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.81zM9.75 15.02V8.98L15.5 12l-5.75 3.02z" />
    </svg>
  );
}

export function ProfileSettings({
  initialProfile,
  leaderboard,
}: {
  initialProfile: CreatorProfile | null;
  leaderboard: CreatorLeaderboardSummary | null;
}) {
  const router = useRouter();
  const [profile, setProfile] = useState<CreatorProfile | null>(initialProfile);
  const [saving, setSaving] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [socialConnecting, setSocialConnecting] = useState<SocialAccount["platform"] | null>(null);
  const [socialUnlinking, setSocialUnlinking] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadProfile = useEffectEvent(async () => {
    try {
      const response = await fetch("/api/me", { cache: "no-store" });
      const data = (await response.json()) as ProfileResponse;
      if (!response.ok || !data.profile) throw new Error(data.error ?? "Could not load your profile.");
      setProfile(data.profile);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your profile.");
    }
  });

  useEffect(() => {
    const refreshOnFocus = () => void loadProfile();
    window.addEventListener("focus", refreshOnFocus);

    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get("oauth_error");
    const linked = params.get("oauth") === "linked";
    if (oauthError || linked) {
      queueMicrotask(() => {
        if (oauthError) {
          setError(oauthError);
          toast.error(oauthError);
        }
        if (linked) {
          const platformKey = (params.get("platform")?.toUpperCase() ?? "TIKTOK") as SocialAccount["platform"];
          const message = `${platformMeta[platformKey]?.name ?? "Social account"} connected successfully.`;
          setNotice(message);
          toast.success(message);
          void loadProfile();
        }
      });
    }

    return () => window.removeEventListener("focus", refreshOnFocus);
  }, []);

  function updateProfile<K extends keyof CreatorProfile>(key: K, value: CreatorProfile[K]) {
    setProfile((current) => (current ? { ...current, [key]: value } : current));
    setNotice("");
  }

  function toggleValue(values: string[], value: string) {
    return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
  }

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profile.name?.trim() || null,
          username: profile.username?.trim().toLowerCase() || null,
          languages: profile.languages,
          categories: profile.categories,
          alertsEnabled: profile.alertsEnabled,
          campaignAlertsEnabled: profile.campaignAlertsEnabled,
        }),
      });
      const data = (await response.json()) as ProfileResponse;
      if (!response.ok || !data.profile) throw new Error(data.error ?? "Could not save your profile.");
      setProfile((current) => (current ? { ...current, ...data.profile } : current));
      setNotice("Profile settings saved.");
      toast.success("Profile settings saved.");
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Could not save your profile.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function connectTelegram() {
    setConnecting(true);
    setError("");
    try {
      const response = await fetch("/api/me/telegram-link-token", { method: "POST" });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error ?? "Could not create a Telegram link.");
      toast.info("Opening Telegram to link your account...");
      window.location.assign(data.url);
      setTimeout(() => setConnecting(false), 3000);
    } catch (connectError) {
      const message = connectError instanceof Error ? connectError.message : "Could not create a Telegram link.";
      setError(message);
      toast.error(message);
      setConnecting(false);
    }
  }

  async function disconnectTelegram() {
    setConnecting(true);
    setError("");
    try {
      const response = await fetch("/api/me/telegram", { method: "DELETE" });
      if (!response.ok) throw new Error("Could not unlink Telegram.");
      setProfile((current) =>
        current
          ? {
              ...current,
              alertsEnabled: false,
              telegram: { connected: false, username: null },
            }
          : current,
      );
      toast.success("Telegram unlinked.");
    } catch (disconnectError) {
      const message = disconnectError instanceof Error ? disconnectError.message : "Could not unlink Telegram.";
      setError(message);
      toast.error(message);
    } finally {
      setConnecting(false);
    }
  }

  async function connectSocial(platform: SocialAccount["platform"]) {
    setSocialConnecting(platform);
    setError("");
    toast.info(`Connecting ${platformMeta[platform].name}...`);
    window.location.assign(`/api/oauth/${platform.toLowerCase()}/start`);
  }

  async function unlinkSocial(accountId: string) {
    setSocialUnlinking(accountId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/social-accounts/${accountId}`, { method: "DELETE" });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not unlink this account.");
      setProfile((current) =>
        current
          ? { ...current, socialAccounts: current.socialAccounts.filter((account) => account.id !== accountId) }
          : current,
      );
      setNotice("Social account unlinked.");
      toast.success("Social account unlinked.");
    } catch (unlinkError) {
      const message = unlinkError instanceof Error ? unlinkError.message : "Could not unlink this account.";
      setError(message);
      toast.error(message);
    } finally {
      setSocialUnlinking(null);
    }
  }

  if (!profile) {
    return <p role="alert" className="py-12 text-sm text-error">{error || "Your profile is unavailable."}</p>;
  }

  const activeSocials = profile.socialAccounts.filter((acc) => acc.isActive);
  const displayIdentity = profile.name?.trim()
    ? profile.name.trim()
    : profile.username
      ? `@${profile.username}`
      : profile.telegram.username
        ? `@${profile.telegram.username}`
        : activeSocials[0]?.handle ?? profile.email ?? "Creator Studio";
  const portfolioHandle = profile.username ?? profile.telegram.username ?? activeSocials[0]?.handle ?? null;
  const userStats = leaderboard?.currentUser;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex items-center justify-end gap-2">
        <span className="text-sm font-medium text-copy-muted">Theme</span>
        <ThemeToggle />
      </div>

      <div className="space-y-8">
      {/* Creator Standing Hero */}
      <section className="overflow-hidden rounded-3xl bg-brand text-on-brand">
        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.25fr_1fr] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-on-brand">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Creator profile
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-on-brand">
                {activeSocials.length}/3 socials linked
              </span>
            </div>

            <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
              {displayIdentity}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-white/80">
              {profile.email && profile.email !== displayIdentity
                ? `${profile.email} · Manage linked channels, alerts, and campaign matching.`
                : "Manage your linked social channels, alerts, and campaign matching."}
            </p>

            <div className="mt-5 flex items-center gap-2 sm:flex-wrap sm:gap-3">
              {portfolioHandle && (
                <Link
                  href={`/u/${encodeURIComponent(portfolioHandle)}`}
                  className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white px-3 text-xs font-bold text-[#0F3D3E] transition-opacity hover:opacity-90 sm:h-10 sm:gap-1.5 sm:px-4"
                >
                  <span className="sm:hidden">Portfolio</span>
                  <span className="hidden sm:inline">Public portfolio</span>
                  <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
                </Link>
              )}
              <Link
                href="/clips"
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-semibold text-on-brand transition-colors hover:bg-white/20 sm:h-10 sm:px-4"
              >
                My Clips
              </Link>
              <Link
                href="/wallet"
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-semibold text-on-brand transition-colors hover:bg-white/20 sm:h-10 sm:px-4"
              >
                Wallet
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/15 bg-black/20 p-4">
              <p className="flex items-center gap-1.5 text-xs font-medium text-white/75">
                <Trophy className="size-3.5 text-amber-300" aria-hidden="true" />
                Leaderboard place
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                {userStats?.rank ? `#${userStats.rank}` : "Unranked"}
              </p>
              <p className="mt-1 text-[11px] text-white/75">
                {userStats?.rank
                  ? `of ${userStats.totalRankedCreators} ranked creators`
                  : "Submit a clip to enter"}
              </p>
            </div>

            <div className="rounded-2xl border border-white/15 bg-black/20 p-4">
              <p className="text-xs font-medium text-white/75">Verified views</p>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                {(userStats?.totalViews ?? 0).toLocaleString("en-US")}
              </p>
              <p className="mt-1 text-[11px] text-white/75">
                {userStats?.viewsToNextRank && userStats?.nextRank
                  ? `+${userStats.viewsToNextRank.toLocaleString("en-US")} to #${userStats.nextRank}`
                  : userStats?.rank === 1
                    ? "Leading the board"
                    : `${userStats?.clipCount ?? 0} verified clips`}
              </p>
            </div>

            <div className="rounded-2xl border border-white/15 bg-black/20 p-4">
              <p className="text-xs font-medium text-white/75">Verified clips</p>
              <p className="mt-2 font-mono text-xl font-bold tabular-nums">
                {userStats?.clipCount ?? 0}
              </p>
            </div>

            <div className="rounded-2xl border border-white/15 bg-black/20 p-4">
              <p className="text-xs font-medium text-white/75">Clip earnings</p>
              <p className="mt-2 font-mono text-xl font-bold tabular-nums">
                {formatEtb(userStats?.earnedSantim ?? 0)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <p role="alert" className="rounded-xl border border-error/40 bg-error/10 px-4 py-3 text-sm text-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm font-medium text-success">
          <Check className="size-4 shrink-0" aria-hidden="true" />
          {notice}
        </p>
      )}

      <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <form onSubmit={saveProfile} className="min-w-0 space-y-6">
          {/* Connected Social Accounts */}
          <section
            id="social-accounts"
            aria-labelledby="accounts-heading"
            className="min-w-0 rounded-2xl border border-border-subtle bg-surface p-4 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="accounts-heading" className="text-lg font-bold text-copy-primary">
                  Connected social channels
                </h2>
              </div>
              <span className="rounded-full bg-subtle px-3 py-1 font-mono text-xs font-semibold text-copy-secondary">
                {activeSocials.length} active
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 sm:mt-5 sm:gap-4">
              {(["TIKTOK", "INSTAGRAM", "YOUTUBE"] as const).map((platform) => {
                const platformAccounts = profile.socialAccounts.filter((item) => item.platform === platform);
                const activePlatformAccounts = platformAccounts.filter((item) => item.isActive);
                const visibleAccounts =
                  activePlatformAccounts.length > 0 ? activePlatformAccounts : platformAccounts;
                const primaryAccount = visibleAccounts[0];
                const meta = platformMeta[platform];
                return (
                  <article
                    key={platform}
                    className={cn(
                      "flex min-w-0 flex-col justify-between rounded-2xl border p-2.5 text-center transition-colors sm:p-4 sm:text-left",
                      activePlatformAccounts.length > 0
                        ? "border-brand/40 bg-base"
                        : "border-border-subtle bg-base",
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-col items-center gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
                        <span
                          title={meta.name}
                          className={cn(
                            "inline-flex size-9 items-center justify-center rounded-xl text-xs font-bold sm:size-auto sm:gap-1.5 sm:rounded-lg sm:px-2.5 sm:py-1",
                            meta.badgeClass,
                          )}
                        >
                          <PlatformIcon platform={platform} />
                          <span className="hidden sm:inline">{meta.name}</span>
                        </span>
                        <span className="truncate text-[11px] font-bold text-copy-primary sm:hidden">
                          {meta.name}
                        </span>
                        {activePlatformAccounts.length > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-success/15 px-1.5 py-0.5 text-[10px] font-semibold text-success sm:gap-1 sm:px-2 sm:text-[11px]">
                            <Check className="size-2.5 sm:size-3" aria-hidden="true" />
                            <span className="hidden sm:inline">
                              {activePlatformAccounts.length > 1 ? `${activePlatformAccounts.length} Active` : "Active"}
                            </span>
                            <span className="sm:hidden">
                              {activePlatformAccounts.length > 1 ? activePlatformAccounts.length : "On"}
                            </span>
                          </span>
                        )}
                      </div>
                      {visibleAccounts.length > 0 ? (
                        <ul className="mt-2 space-y-1 sm:mt-3 sm:space-y-1.5">
                          {visibleAccounts.map((acc) => (
                            <li key={acc.id} className="flex flex-col items-center justify-between gap-0.5 text-[11px] sm:flex-row sm:gap-2 sm:text-xs">
                              <span className="max-w-full truncate font-semibold text-copy-primary">
                                {acc.isActive ? acc.handle : `${acc.handle} (Reconnect)`}
                              </span>
                              <button
                                type="button"
                                onClick={() => void unlinkSocial(acc.id)}
                                disabled={socialUnlinking === acc.id}
                                className="shrink-0 font-semibold text-error hover:underline disabled:opacity-50"
                              >
                                {socialUnlinking === acc.id ? "…" : "Unlink"}
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 truncate text-[11px] font-medium text-copy-muted sm:mt-3 sm:text-sm sm:font-semibold sm:text-copy-primary">
                          Not linked
                        </p>
                      )}
                      <p className="mt-1 hidden text-xs text-copy-muted sm:block">{meta.hint}</p>
                    </div>

                    <div className="mt-2.5 flex flex-col gap-2 sm:mt-4">
                      {primaryAccount && !primaryAccount.isActive ? (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => void connectSocial(platform)}
                          disabled={socialConnecting === platform}
                          className="h-8 w-full border-surface-border px-1.5 text-[11px] sm:h-9 sm:px-3 sm:text-xs"
                        >
                          {socialConnecting === platform ? (
                            <Loading size="xs" aria-hidden="true" />
                          ) : null}
                          <span className="truncate">Reconnect</span>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant={activePlatformAccounts.length > 0 ? "outline" : "default"}
                          onClick={() => void connectSocial(platform)}
                          disabled={socialConnecting === platform}
                          className={cn(
                            "h-8 w-full gap-1 px-1.5 text-[11px] sm:h-9 sm:gap-1.5 sm:px-3 sm:text-xs",
                            activePlatformAccounts.length > 0
                              ? "border-surface-border"
                              : "bg-brand text-on-brand hover:bg-brand-hover",
                          )}
                        >
                          {socialConnecting === platform ? (
                            <Loading size="xs" aria-hidden="true" />
                          ) : (
                            <ExternalLink className="hidden size-3.5 sm:inline" aria-hidden="true" />
                          )}
                          <span className="truncate sm:hidden">
                            {activePlatformAccounts.length > 0 ? "Add" : "Link"}
                          </span>
                          <span className="hidden truncate sm:inline">
                            {activePlatformAccounts.length > 0 ? "Connect another" : "Connect"}
                          </span>
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Telegram Alerts */}
          <section
            aria-labelledby="telegram-heading"
            className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface p-6"
          >
            <div>
              <div className="flex items-center gap-2">
                <Send className="size-4 text-brand" aria-hidden="true" />
                <h2 id="telegram-heading" className="text-base font-bold text-copy-primary">
                  Telegram alerts
                </h2>
              </div>
              <p className="mt-1.5 text-xs text-copy-secondary">
                {profile.telegram.connected
                  ? `Connected${profile.telegram.username ? ` as @${profile.telegram.username}` : ""}. Receive instant clip review and campaign updates.`
                  : "Connect Telegram for instant campaign drops and clip approvals."}
              </p>
            </div>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                {profile.telegram.connected ? (
                  <>
                    <div className="inline-flex h-10 items-center gap-2 rounded-xl border border-success/30 bg-success/10 px-3.5 text-xs font-semibold text-success">
                      <Check className="size-4" aria-hidden="true" />
                      Connected{profile.telegram.username ? ` · @${profile.telegram.username}` : ""}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void disconnectTelegram()}
                      disabled={connecting}
                      className="h-10 border-error/40 text-xs text-error hover:bg-error/10"
                    >
                      Unlink
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    onClick={connectTelegram}
                    disabled={connecting}
                    className="h-11 w-full gap-2 bg-brand px-4 text-on-brand hover:bg-brand-hover"
                  >
                    {connecting ? (
                      <Loading size="sm" aria-hidden="true" />
                    ) : (
                      <ExternalLink className="size-4" aria-hidden="true" />
                    )}
                    Connect Telegram
                  </Button>
                )}
              </div>
            </section>

          {/* Campaign Matching Preferences */}
          <section
            aria-labelledby="alerts-heading"
            className="rounded-2xl border border-border-subtle bg-surface p-6"
          >
            <div className="flex flex-col gap-4 border-b border-surface-border pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="size-4 text-brand" aria-hidden="true" />
                  <h2 id="alerts-heading" className="text-lg font-bold text-copy-primary">
                    Campaign matching
                  </h2>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border border-surface-border bg-base px-3.5 py-2 text-xs font-semibold text-copy-primary">
                  <input
                    type="checkbox"
                    checked={profile.alertsEnabled}
                    onChange={(event) => updateProfile("alertsEnabled", event.target.checked)}
                    className="size-4 accent-brand"
                  />
                  Telegram alerts
                </label>
                <label className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border border-surface-border bg-base px-3.5 py-2 text-xs font-semibold text-copy-primary">
                  <input
                    type="checkbox"
                    checked={profile.campaignAlertsEnabled}
                    disabled={!profile.alertsEnabled}
                    onChange={(event) => updateProfile("campaignAlertsEnabled", event.target.checked)}
                    className="size-4 accent-brand disabled:opacity-50"
                  />
                  Campaign broadcasts
                </label>
              </div>
            </div>

            <div className="mt-5 space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="creatorDisplayName" className="text-xs font-semibold text-copy-secondary">
                    Display name
                  </label>
                  <Input
                    id="creatorDisplayName"
                    value={profile.name ?? ""}
                    onChange={(event) => updateProfile("name", event.target.value)}
                    maxLength={80}
                    placeholder="e.g. Hana Creates"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="creatorUsername" className="text-xs font-semibold text-copy-secondary">
                    Public handle (@username)
                  </label>
                  <Input
                    id="creatorUsername"
                    value={profile.username ?? ""}
                    onChange={(event) =>
                      updateProfile("username", event.target.value.replace(/^@+/, "").toLowerCase())
                    }
                    maxLength={20}
                    placeholder="e.g. hana_creates"
                  />
                </div>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-copy-secondary">Content categories</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {CREATOR_CATEGORIES.map((category) => {
                    const selected = profile.categories.includes(category);
                    return (
                      <label
                        key={category}
                        className={cn(
                          "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                          selected
                            ? "border-brand bg-brand text-on-brand"
                            : "border-surface-border bg-base text-copy-secondary hover:border-brand/50 hover:text-copy-primary",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => updateProfile("categories", toggleValue(profile.categories, category))}
                          className="sr-only"
                        />
                        {selected && <Check className="size-3.5" aria-hidden="true" />}
                        {category}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 id="languages-heading" className="text-xs font-semibold text-copy-secondary">
                  Content languages
                </h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {CONTENT_LANGUAGES.map((language) => {
                    const selected = profile.languages.includes(language);
                    return (
                      <label
                        key={language}
                        className={cn(
                          "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                          selected
                            ? "border-brand bg-brand text-on-brand"
                            : "border-surface-border bg-base text-copy-secondary hover:border-brand/50 hover:text-copy-primary",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => updateProfile("languages", toggleValue(profile.languages, language))}
                          className="sr-only"
                        />
                        {selected && <Check className="size-3.5" aria-hidden="true" />}
                        {language}
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          <div className="flex flex-col-reverse gap-3 rounded-2xl border border-border-subtle bg-surface p-4 sm:flex-row sm:items-center sm:justify-end sm:p-5">
            <Button
              type="submit"
              disabled={saving}
              className="h-11 w-full shrink-0 gap-2 bg-brand px-6 text-on-brand hover:bg-brand-hover sm:w-auto"
            >
              {saving ? (
                <Loading size="sm" aria-hidden="true" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              {saving ? "Saving…" : "Save settings"}
            </Button>
          </div>
        </form>

        {/* Sticky Leaderboard Sidebar */}
        {leaderboard && (
          <aside className="self-start lg:sticky lg:top-6">
            <CreatorLeaderboard leaderboard={leaderboard} />
          </aside>
        )}
      </div>
      </div>
    </div>
  );
}
