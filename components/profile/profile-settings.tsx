"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  LoaderCircle,
  Phone,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CreatorLeaderboard } from "@/components/profile/creator-leaderboard";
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
  email: string | null;
  emailRegistered: boolean;
  telebirrPhone: string | null;
  languages: string[];
  categories: string[];
  alertsEnabled: boolean;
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
          telebirrPhone: profile.telebirrPhone ?? "",
          languages: profile.languages,
          categories: profile.categories,
          alertsEnabled: profile.alertsEnabled,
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
    } catch (connectError) {
      const message = connectError instanceof Error ? connectError.message : "Could not create a Telegram link.";
      setError(message);
      toast.error(message);
      setConnecting(false);
    }
  }

  async function connectSocial(platform: SocialAccount["platform"]) {
    setSocialConnecting(platform);
    setError("");
    toast.info(`Connecting ${platformMeta[platform].name}...`);
    router.push(`/api/oauth/${platform.toLowerCase()}/start`);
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
  const displayIdentity = profile.telegram.username
    ? `@${profile.telegram.username}`
    : activeSocials[0]?.handle ?? profile.email ?? "Creator Studio";
  const portfolioHandle = profile.telegram.username ?? activeSocials[0]?.handle ?? null;
  const userStats = leaderboard?.currentUser;

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Creator Standing Hero */}
      <section className="overflow-hidden rounded-3xl bg-brand text-on-brand">
        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.25fr_1fr] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-on-brand">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Creator profile
              </span>
              {profile.telebirrPhone ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-on-brand">
                  <Check className="size-3" aria-hidden="true" />
                  Telebirr ready
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/25 px-3 py-1 text-xs font-semibold text-amber-100">
                  Add Telebirr to withdraw
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-on-brand">
                {activeSocials.length}/3 socials linked
              </span>
            </div>

            <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
              {displayIdentity}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-white/80">
              {profile.email && profile.email !== displayIdentity
                ? `${profile.email} · Manage payouts, linked channels, and campaign matching.`
                : "Manage your Telebirr payout number, linked social channels, and campaign matching."}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              {portfolioHandle && (
                <Link
                  href={`/u/${encodeURIComponent(portfolioHandle)}`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-xs font-bold text-[#252A34] transition-opacity hover:opacity-90"
                >
                  Public portfolio
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Link>
              )}
              <Link
                href="/clips"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-semibold text-on-brand transition-colors hover:bg-white/20"
              >
                My Clips
              </Link>
              <Link
                href="/wallet"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-semibold text-on-brand transition-colors hover:bg-white/20"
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

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <form onSubmit={saveProfile} className="space-y-6">
          {/* Connected Social Accounts */}
          <section
            id="social-accounts"
            aria-labelledby="accounts-heading"
            className="rounded-2xl border border-surface-border bg-surface p-6"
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

            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {(["TIKTOK", "INSTAGRAM", "YOUTUBE"] as const).map((platform) => {
                const account = profile.socialAccounts.find((item) => item.platform === platform);
                const meta = platformMeta[platform];
                return (
                  <article
                    key={platform}
                    className={cn(
                      "flex flex-col justify-between rounded-2xl border p-4 transition-colors",
                      account?.isActive
                        ? "border-brand/40 bg-base"
                        : "border-surface-border bg-base",
                    )}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className={cn("inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold", meta.badgeClass)}>
                          <PlatformIcon platform={platform} />
                          {meta.name}
                        </span>
                        {account?.isActive && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-semibold text-success">
                            <Check className="size-3" aria-hidden="true" />
                            Active
                          </span>
                        )}
                      </div>
                      <p className="mt-3 truncate text-sm font-semibold text-copy-primary">
                        {account?.isActive
                          ? account.handle
                          : account
                            ? "Reconnect required"
                            : "Not connected"}
                      </p>
                      <p className="mt-1 text-xs text-copy-muted">{meta.hint}</p>
                    </div>

                    <div className="mt-4 flex flex-col gap-2">
                      {account ? (
                        <>
                          {!account.isActive && (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => void connectSocial(platform)}
                              disabled={socialConnecting === platform}
                              className="h-9 border-surface-border text-xs"
                            >
                              {socialConnecting === platform ? (
                                <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                              ) : null}
                              Reconnect
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => void unlinkSocial(account.id)}
                            disabled={socialUnlinking === account.id}
                            className="h-9 border-error/40 text-xs text-error hover:bg-error/10"
                          >
                            {socialUnlinking === account.id ? (
                              <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                            ) : null}
                            Unlink
                          </Button>
                        </>
                      ) : (
                        <Button
                          type="button"
                          onClick={() => void connectSocial(platform)}
                          disabled={socialConnecting === platform}
                          className="h-9 w-full gap-1.5 bg-brand text-xs text-on-brand hover:bg-brand-hover"
                        >
                          {socialConnecting === platform ? (
                            <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <ExternalLink className="size-3.5" aria-hidden="true" />
                          )}
                          Connect
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Payout & Telegram Row */}
          <div className="grid gap-6 sm:grid-cols-2">
            <section
              id="telebirr"
              aria-labelledby="payout-heading"
              className="rounded-2xl border border-surface-border bg-surface p-6"
            >
              <div className="flex items-center gap-2">
                <Phone className="size-4 text-brand" aria-hidden="true" />
                <h2 id="payout-heading" className="text-base font-bold text-copy-primary">
                  Telebirr payout number
                </h2>
              </div>
              <p className="mt-1.5 text-xs text-copy-secondary">
                Used for creator withdrawals and shown only to payout admins.
              </p>
              <label htmlFor="telebirr-phone" className="mt-4 block text-xs font-semibold text-copy-primary">
                Mobile number
              </label>
              <Input
                id="telebirr-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+251912345678 or 0912345678"
                value={profile.telebirrPhone ?? ""}
                onChange={(event) => updateProfile("telebirrPhone", event.target.value)}
                className="mt-1.5 h-11 border-surface-border bg-base"
                aria-describedby="telebirr-help"
              />
              {/* <p id="telebirr-help" className="mt-2 text-[11px] text-copy-muted">
                Ethiopian numbers starting with 09, 07, +2519, or +2517.
              </p> */}
            </section>

            <section
              aria-labelledby="telegram-heading"
              className="flex flex-col justify-between rounded-2xl border border-surface-border bg-surface p-6"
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
                    ? `Connected${profile.telegram.username ? ` as @${profile.telegram.username}` : ""}. Receive instant clip review and payout updates.`
                    : "Connect Telegram for instant campaign drops, clip approvals, and payout receipts."}
                </p>
              </div>

              <div className="mt-5">
                {profile.telegram.connected ? (
                  <div className="inline-flex h-10 items-center gap-2 rounded-xl border border-success/30 bg-success/10 px-3.5 text-xs font-semibold text-success">
                    <Check className="size-4" aria-hidden="true" />
                    Connected{profile.telegram.username ? ` · @${profile.telegram.username}` : ""}
                  </div>
                ) : (
                  <Button
                    type="button"
                    onClick={connectTelegram}
                    disabled={connecting}
                    className="h-11 w-full gap-2 bg-brand px-4 text-on-brand hover:bg-brand-hover"
                  >
                    {connecting ? (
                      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <ExternalLink className="size-4" aria-hidden="true" />
                    )}
                    Connect Telegram
                  </Button>
                )}
              </div>
            </section>
          </div>

          {/* Campaign Matching Preferences */}
          <section
            aria-labelledby="alerts-heading"
            className="rounded-2xl border border-surface-border bg-surface p-6"
          >
            <div className="flex flex-col gap-4 border-b border-surface-border pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="size-4 text-brand" aria-hidden="true" />
                  <h2 id="alerts-heading" className="text-lg font-bold text-copy-primary">
                    Campaign matching
                  </h2>
                </div>
              </div>
              <label className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border border-surface-border bg-base px-3.5 py-2 text-xs font-semibold text-copy-primary">
                <input
                  type="checkbox"
                  checked={profile.alertsEnabled}
                  onChange={(event) => updateProfile("alertsEnabled", event.target.checked)}
                  className="size-4 accent-brand"
                />
                Enable alerts
              </label>
            </div>

            <div className="mt-5 space-y-6">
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

          <div className="flex flex-col gap-3 rounded-2xl border border-surface-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-copy-muted">
              Changes to your Telebirr number and matching preferences take effect immediately after saving.
            </p>
            <Button
              type="submit"
              disabled={saving}
              className="h-11 shrink-0 gap-2 bg-brand px-6 text-on-brand hover:bg-brand-hover"
            >
              {saving ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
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
  );
}
