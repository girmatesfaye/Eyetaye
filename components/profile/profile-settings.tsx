"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, LoaderCircle, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CONTENT_LANGUAGES, CREATOR_CATEGORIES } from "@/lib/profile/options";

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

const platformNames: Record<SocialAccount["platform"], string> = {
  TIKTOK: "TikTok",
  INSTAGRAM: "Instagram",
  YOUTUBE: "YouTube",
};

export function ProfileSettings({ initialProfile }: { initialProfile: CreatorProfile | null }) {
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
        if (oauthError) setError(oauthError);
        if (linked) {
          setNotice(`${platformNames[(params.get("platform")?.toUpperCase() ?? "TIKTOK") as SocialAccount["platform"]] ?? "Social account"} connected successfully.`);
          void loadProfile();
        }
      });
    }

    return () => window.removeEventListener("focus", refreshOnFocus);
  }, []);

  function updateProfile<K extends keyof CreatorProfile>(key: K, value: CreatorProfile[K]) {
    setProfile((current) => current ? { ...current, [key]: value } : current);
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
      setProfile((current) => current ? { ...current, ...data.profile } : current);
      setNotice("Profile settings saved.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save your profile.");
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
      window.location.assign(data.url);
    } catch (connectError) {
      setError(connectError instanceof Error ? connectError.message : "Could not create a Telegram link.");
      setConnecting(false);
    }
  }

  async function connectSocial(platform: SocialAccount["platform"]) {
    setSocialConnecting(platform);
    setError("");
    router.push(`/api/oauth/${platform.toLowerCase()}/start`);
  }

  async function unlinkSocial(accountId: string) {
    setSocialUnlinking(accountId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/social-accounts/${accountId}`, { method: "DELETE" });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not unlink this account.");
      setProfile((current) => current ? { ...current, socialAccounts: current.socialAccounts.filter((account) => account.id !== accountId) } : current);
      setNotice("Social account unlinked.");
    } catch (unlinkError) {
      setError(unlinkError instanceof Error ? unlinkError.message : "Could not unlink this account.");
    } finally {
      setSocialUnlinking(null);
    }
  }

  if (!profile) {
    return <p role="alert" className="py-12 text-sm text-error">{error || "Your profile is unavailable."}</p>;
  }

  return (
    <div className="max-w-4xl">
      <header className="border-b border-surface-border pb-7">
        <p className="text-sm font-semibold text-brand">Creator workspace</p>
        <h1 className="mt-2 text-3xl font-bold tracking-normal text-copy-primary">Profile settings</h1>
        <p className="mt-2 text-sm text-copy-secondary">Manage your payout details and the campaigns you want to hear about.</p>
        {profile.email && <p className="mt-4 text-sm text-copy-muted">{profile.email}</p>}
      </header>

      {error && <p role="alert" className="mt-5 rounded-xl border border-error/40 bg-error/10 px-4 py-3 text-sm text-error">{error}</p>}
      {notice && <p role="status" className="mt-5 flex items-center gap-2 text-sm font-medium text-success"><Check className="size-4" aria-hidden="true" />{notice}</p>}

      <form onSubmit={saveProfile} className="divide-y divide-surface-border">
        <section aria-labelledby="payout-heading" className="py-8">
          <div className="max-w-xl">
            <h2 id="payout-heading" className="text-lg font-bold text-copy-primary">Telebirr payout number</h2>
            <p className="mt-1 text-sm text-copy-secondary">Your number is used for creator withdrawals and is only shown to payout admins.</p>
            <label htmlFor="telebirr-phone" className="mt-5 block text-sm font-semibold text-copy-primary">Mobile number</label>
            <Input
              id="telebirr-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+251912345678 or 0912345678"
              value={profile.telebirrPhone ?? ""}
              onChange={(event) => updateProfile("telebirrPhone", event.target.value)}
              className="mt-2 h-11 max-w-sm border-surface-border bg-surface"
              aria-describedby="telebirr-help"
            />
            <p id="telebirr-help" className="mt-2 text-xs text-copy-muted">Ethiopian mobile numbers beginning with 09, 07, +2519, or +2517 are accepted.</p>
          </div>
        </section>

        <section aria-labelledby="alerts-heading" className="py-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 id="alerts-heading" className="text-lg font-bold text-copy-primary">Campaign alerts</h2>
              <p className="mt-1 text-sm text-copy-secondary">Choose the categories that match your content.</p>
            </div>
            <label className="flex min-h-11 shrink-0 items-center gap-3 text-sm font-semibold text-copy-primary">
              <input
                type="checkbox"
                checked={profile.alertsEnabled}
                onChange={(event) => updateProfile("alertsEnabled", event.target.checked)}
                className="size-4 accent-brand"
              />
              Enable campaign alerts
            </label>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
            {CREATOR_CATEGORIES.map((category) => (
              <label key={category} className="flex min-h-10 items-center gap-3 text-sm text-copy-secondary">
                <input
                  type="checkbox"
                  checked={profile.categories.includes(category)}
                  onChange={() => updateProfile("categories", toggleValue(profile.categories, category))}
                  className="size-4 accent-brand"
                />
                {category}
              </label>
            ))}
          </div>
        </section>

        <section aria-labelledby="languages-heading" className="py-8">
          <h2 id="languages-heading" className="text-lg font-bold text-copy-primary">Campaign content languages</h2>
          <p className="mt-1 text-sm text-copy-secondary">These preferences match you with campaigns for content in languages you work with. Your interface stays in English.</p>
          <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
            {CONTENT_LANGUAGES.map((language) => (
              <label key={language} className="flex min-h-10 items-center gap-3 text-sm text-copy-secondary">
                <input
                  type="checkbox"
                  checked={profile.languages.includes(language)}
                  onChange={() => updateProfile("languages", toggleValue(profile.languages, language))}
                  className="size-4 accent-brand"
                />
                {language}
              </label>
            ))}
          </div>
        </section>

        <section aria-labelledby="telegram-heading" className="py-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="telegram-heading" className="text-lg font-bold text-copy-primary">Telegram alerts</h2>
              <p className="mt-1 text-sm text-copy-secondary">
                {profile.telegram.connected
                  ? `Connected${profile.telegram.username ? ` as @${profile.telegram.username}` : ""}.`
                  : "Connect Telegram for instant campaign alerts and review updates."}
              </p>
            </div>
            {profile.telegram.connected ? (
              <span className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-success"><Check className="size-4" aria-hidden="true" />Connected</span>
            ) : (
              <Button type="button" onClick={connectTelegram} disabled={connecting} className="h-11 gap-2 bg-brand px-4 text-on-brand hover:bg-brand-hover">
                {connecting ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <ExternalLink className="size-4" aria-hidden="true" />}
                Connect Telegram
              </Button>
            )}
          </div>
        </section>

        <section aria-labelledby="accounts-heading" className="py-8">
          <h2 id="accounts-heading" className="text-lg font-bold text-copy-primary">Connected accounts</h2>
          <p className="mt-1 text-sm text-copy-secondary">Link an account to submit and verify your clips. Access tokens stay private.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(["TIKTOK", "INSTAGRAM", "YOUTUBE"] as const).map((platform) => {
              const account = profile.socialAccounts.find((item) => item.platform === platform);
              const instagram = platform === "INSTAGRAM";
              return (
                <article key={platform} className="rounded-2xl border border-surface-border bg-surface p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-copy-primary">{platformNames[platform]}</h3>
                      {instagram && <p className="mt-1 text-xs text-copy-muted">A Professional account is required.</p>}
                    </div>
                    {account?.isActive && <Check className="size-5 shrink-0 text-success" aria-label="Connected" />}
                  </div>
                  <p className="mt-4 min-h-10 text-sm text-copy-secondary">
                    {account?.isActive ? account.handle : account ? "Reconnect required" : "Not connected"}
                  </p>
                  {account ? (
                    <div className="mt-4 flex flex-col gap-2">
                      {!account.isActive && (
                        <Button type="button" variant="outline" onClick={() => void connectSocial(platform)} disabled={socialConnecting === platform} className="h-10 border-surface-border">
                          {socialConnecting === platform ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
                          Reconnect
                        </Button>
                      )}
                      <Button type="button" variant="outline" onClick={() => void unlinkSocial(account.id)} disabled={socialUnlinking === account.id} className="h-10 border-error/40 text-error hover:bg-error/10">
                        {socialUnlinking === account.id ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
                        Unlink account
                      </Button>
                    </div>
                  ) : (
                    <Button type="button" onClick={() => void connectSocial(platform)} disabled={socialConnecting === platform} className="mt-4 h-10 w-full gap-2 bg-brand text-on-brand hover:bg-brand-hover">
                      {socialConnecting === platform ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <ExternalLink className="size-4" aria-hidden="true" />}
                      Connect
                    </Button>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <div className="flex flex-col gap-3 py-7 sm:flex-row sm:items-center">
          <Button type="submit" disabled={saving} className="h-11 gap-2 bg-brand px-5 text-on-brand hover:bg-brand-hover">
            {saving ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
            {saving ? "Saving…" : "Save settings"}
          </Button>
          <p className="text-xs text-copy-muted">Your selected preferences are used for campaign matching.</p>
        </div>
      </form>
    </div>
  );
}