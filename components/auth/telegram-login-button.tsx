"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// Render Telegram Login Widget and forward authentication errors to the parent form.
export function TelegramLoginButton({ onError }: { onError?: (message: string) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onErrorRef = useRef(onError);
  const router = useRouter();
  const [localError, setLocalError] = useState("");

  // Keep the latest error callback ref synced outside render.
  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    const botName = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME?.replace(/^@/, "");
    const container = containerRef.current;
    if (!botName || !container) return;

    const callbackName = "klipetTelegramLogin";
    (window as unknown as Record<string, unknown>)[callbackName] = async (payload: Record<string, unknown>) => {
      setLocalError("");
      onErrorRef.current?.("");
      try {
        const response = await fetch("/api/auth/telegram", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (response.ok) {
          const data = (await response.json().catch(() => null)) as { next?: string } | null;
          router.replace(data?.next ?? "/discover");
          router.refresh();
          return;
        }
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        const message = data?.error ?? "Telegram sign-in failed.";
        if (onErrorRef.current) onErrorRef.current(message);
        else setLocalError(message);
      } catch {
        const message = "Network error during Telegram sign-in.";
        if (onErrorRef.current) onErrorRef.current(message);
        else setLocalError(message);
      }
    };

    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.async = true;
    script.setAttribute("data-telegram-login", botName);
    script.setAttribute("data-size", "large");
    script.setAttribute("data-userpic", "false");
    script.setAttribute("data-onauth", callbackName + "(user)");
    script.setAttribute("data-request-access", "write");
    container.appendChild(script);

    return () => {
      container.replaceChildren();
      delete (window as unknown as Record<string, unknown>)[callbackName];
    };
  }, [router]);

  return (
    <div className="flex flex-col items-center gap-2">
      <div ref={containerRef} aria-label="Continue with Telegram" />
      {localError && <p className="text-xs text-error">{localError}</p>}
    </div>
  );
}
