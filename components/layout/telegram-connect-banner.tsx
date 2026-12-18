"use client";

import { useEffect, useState } from "react";
import { BellRing, ExternalLink, X } from "lucide-react";
import { Loading } from "@/components/ui/loading";
import { Button } from "@/components/ui/button";

type BannerProfileResponse = {
  profile?: {
    emailRegistered: boolean;
    telegram: { connected: boolean };
  };
};

const DISMISSED_KEY = "creator-telegram-banner-dismissed";

export function TelegramConnectBanner() {
  const [visible, setVisible] = useState(false);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkConnection() {
      try {
        const response = await fetch("/api/me", { cache: "no-store" });
        const data = (await response.json()) as BannerProfileResponse;
        if (!active) return;
        const dismissed = sessionStorage.getItem(DISMISSED_KEY) === "true";
        setVisible(Boolean(
          !dismissed &&
          response.ok &&
          data.profile &&
          !data.profile.telegram.connected,
        ));
      } catch {
        if (active) setVisible(false);
      }
    }

    void checkConnection();
    window.addEventListener("focus", checkConnection);
    return () => {
      active = false;
      window.removeEventListener("focus", checkConnection);
    };
  }, []);

  async function connectTelegram() {
    setConnecting(true);
    try {
      const response = await fetch("/api/me/telegram-link-token", { method: "POST" });
      const data = (await response.json()) as { url?: string };
      if (!response.ok || !data.url) {
        setConnecting(false);
        return;
      }
      window.location.assign(data.url);
      setTimeout(() => setConnecting(false), 3000);
    } catch {
      setConnecting(false);
    }
  }

  function dismiss() {
    sessionStorage.setItem(DISMISSED_KEY, "true");
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <aside className="mb-7 flex flex-col gap-4 border-b border-surface-border bg-brand-dim px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="flex min-w-0 items-start gap-3">
        <BellRing className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden="true" />
        <p className="text-sm font-semibold leading-6 text-copy-primary">Connect Telegram to get instant campaign alerts &amp; review updates</p>
      </div>
      <div className="flex shrink-0 items-center gap-2 pl-8 sm:pl-0">
        <Button type="button" onClick={connectTelegram} disabled={connecting} className="h-10 gap-2 bg-brand px-3 text-on-brand hover:bg-brand-hover">
          {connecting ? <Loading size="sm" aria-hidden="true" /> : <ExternalLink className="size-4" aria-hidden="true" />}
          Connect Telegram
        </Button>
        <Button type="button" variant="ghost" size="icon" onClick={dismiss} aria-label="Dismiss Telegram connection banner" title="Dismiss" className="size-10 text-copy-secondary">
          <X className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </aside>
  );
}