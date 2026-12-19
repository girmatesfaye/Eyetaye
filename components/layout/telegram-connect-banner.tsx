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
    <aside className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-surface-border/70 bg-brand-dim px-3 py-2 sm:mb-7 sm:gap-4 sm:rounded-none sm:border-x-0 sm:border-t-0 sm:border-b sm:border-surface-border sm:px-5 sm:py-4">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <BellRing className="size-4 shrink-0 text-brand sm:size-5" aria-hidden="true" />
        <p className="truncate text-xs font-semibold leading-tight text-copy-primary sm:hidden">
          Connect Telegram for alerts
        </p>
        <p className="hidden text-sm font-semibold leading-6 text-copy-primary sm:block">
          Connect Telegram to get instant campaign alerts &amp; review updates
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <Button
          type="button"
          onClick={connectTelegram}
          disabled={connecting}
          className="h-8 gap-1.5 rounded-lg bg-brand px-2.5 text-xs text-on-brand hover:bg-brand-hover sm:h-10 sm:gap-2 sm:rounded-xl sm:px-3 sm:text-sm"
        >
          {connecting ? (
            <Loading size="sm" aria-hidden="true" />
          ) : (
            <ExternalLink className="size-3.5 sm:size-4" aria-hidden="true" />
          )}
          <span className="sm:hidden">Connect</span>
          <span className="hidden sm:inline">Connect Telegram</span>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={dismiss}
          aria-label="Dismiss Telegram connection banner"
          title="Dismiss"
          className="size-8 shrink-0 text-copy-secondary sm:size-10"
        >
          <X className="size-3.5 sm:size-4" aria-hidden="true" />
        </Button>
      </div>
    </aside>
  );
}