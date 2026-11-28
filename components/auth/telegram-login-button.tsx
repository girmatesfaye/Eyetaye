"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export function TelegramLoginButton() {
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const botName = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME;
    const container = containerRef.current;
    if (!botName || !container) return;

    const callbackName = "klipetTelegramLogin";
    (window as unknown as Record<string, unknown>)[callbackName] = async (payload: Record<string, unknown>) => {
      const response = await fetch("/api/auth/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.ok) router.replace("/discover");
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

  return <div ref={containerRef} aria-label="Continue with Telegram" />;
}
