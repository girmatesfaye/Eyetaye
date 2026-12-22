"use client";

import { useState } from "react";
import { BellRing, ExternalLink, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";

interface TelegramLinkCardProps {
  title: string;
  description: string;
  initialConnected: boolean;
  initialUsername: string | null;
  subtle?: boolean;
}

export function TelegramLinkCard({
  title,
  description,
  initialConnected,
  initialUsername,
  subtle = false,
}: TelegramLinkCardProps) {
  const [connected, setConnected] = useState(initialConnected);
  const [username, setUsername] = useState<string | null>(initialUsername);
  const [busy, setBusy] = useState<"connect" | "disconnect" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleConnect() {
    setBusy("connect");
    setError(null);
    try {
      const response = await fetch("/api/me/telegram-link-token", { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        setError(data.error ?? "Could not start Telegram linking.");
        setBusy(null);
        return;
      }
      window.location.assign(data.url);
      setTimeout(() => setBusy(null), 3000);
    } catch {
      setError("Could not reach the server. Please try again.");
      setBusy(null);
    }
  }

  async function handleDisconnect() {
    setBusy("disconnect");
    setError(null);
    try {
      const response = await fetch("/api/me/telegram", { method: "DELETE" });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not disconnect Telegram.");
        return;
      }
      setConnected(false);
      setUsername(null);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      className={
        subtle
          ? "rounded-2xl border border-surface-border bg-base p-5"
          : "rounded-2xl border border-border-subtle bg-surface p-6"
      }
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <BellRing
            className={subtle ? "mt-0.5 size-4 shrink-0 text-copy-secondary" : "mt-0.5 size-5 shrink-0 text-brand"}
            aria-hidden="true"
          />
          <div className="space-y-1">
            <h2 className={subtle ? "text-sm font-semibold text-copy-primary" : "text-base font-bold text-copy-primary"}>
              {title}
            </h2>
            <p className="text-xs leading-5 text-copy-secondary">{description}</p>
            {connected && (
              <p className="text-xs font-medium text-brand">
                Connected{username ? ` as @${username}` : ""}
              </p>
            )}
            {error && <p className="text-xs text-danger">{error}</p>}
          </div>
        </div>
        <div className="shrink-0">
          {connected ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDisconnect}
              disabled={busy !== null}
              className="gap-1.5"
            >
              {busy === "disconnect" ? <Loading size="sm" aria-hidden="true" /> : <Unlink className="size-3.5" aria-hidden="true" />}
              Disconnect
            </Button>
          ) : (
            <Button
              type="button"
              variant={subtle ? "outline" : "default"}
              size="sm"
              onClick={handleConnect}
              disabled={busy !== null}
              className="gap-1.5"
            >
              {busy === "connect" ? <Loading size="sm" aria-hidden="true" /> : <ExternalLink className="size-3.5" aria-hidden="true" />}
              Connect Telegram
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}

