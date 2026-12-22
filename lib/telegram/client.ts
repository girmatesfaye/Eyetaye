export type TelegramInlineButton =
  | { text: string; url: string }
  | { text: string; callback_data: string };

export class TelegramApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "TelegramApiError";
  }
}

export interface TelegramSendResult {
  ok: boolean;
  blocked: boolean;
  retryAfterSeconds?: number;
  error?: string;
}

export function getTelegramAppUrl(): string {
  const raw = process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return raw.replace(/\/$/, "");
}

function isLocalHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1" ||
    normalized === "[::1]" ||
    normalized.endsWith(".local")
  );
}

export function isPublicHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && !isLocalHostname(parsed.hostname);
  } catch {
    return false;
  }
}

export function resolveTelegramPhotoUrl(rawUrl: string | null | undefined): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("/")) {
    const base = getTelegramAppUrl();
    const resolved = `${base}${trimmed}`;
    return isPublicHttpsUrl(resolved) ? resolved : null;
  }

  return isPublicHttpsUrl(trimmed) ? trimmed : null;
}

function sanitizeTelegramButtons(buttons: TelegramInlineButton[]): TelegramInlineButton[] {
  return buttons.filter((button) => {
    if (!("url" in button)) return true;
    try {
      const parsed = new URL(button.url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
      // Telegram rejects localhost inline button URLs with BUTTON_URL_INVALID.
      if (isLocalHostname(parsed.hostname)) return false;
      return true;
    } catch {
      return false;
    }
  });
}

function buildReplyMarkup(buttons: TelegramInlineButton[]) {
  const safeButtons = sanitizeTelegramButtons(buttons);
  if (!safeButtons.length) return {};
  return {
    reply_markup: {
      inline_keyboard: [
        safeButtons.map((button) =>
          "url" in button
            ? { text: button.text, url: button.url }
            : { text: button.text, callback_data: button.callback_data },
        ),
      ],
    },
  };
}

async function postTelegramApi(
  method: "sendMessage" | "sendPhoto",
  payload: Record<string, unknown>,
): Promise<TelegramSendResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    return { ok: false, blocked: false, error: "Telegram bot is not configured." };
  }

  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  let body: { ok?: boolean; description?: string; parameters?: { retry_after?: number } } = {};
  try {
    body = (await response.json()) as typeof body;
  } catch {
    body = {};
  }

  const blocked =
    response.status === 403 ||
    /forbidden|bot was blocked|chat not found/i.test(body.description ?? "");
  if (!response.ok || body.ok === false) {
    return {
      ok: false,
      blocked,
      retryAfterSeconds: body.parameters?.retry_after,
      error: body.description ?? `Telegram API returned ${response.status}.`,
    };
  }

  return { ok: true, blocked: false };
}

export async function sendTelegramMessage(
  chatId: string,
  text: string,
  buttons: TelegramInlineButton[] = [],
): Promise<TelegramSendResult> {
  return postTelegramApi("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    ...buildReplyMarkup(buttons),
  });
}

export async function sendTelegramPhoto(
  chatId: string,
  photoUrl: string,
  caption: string,
  buttons: TelegramInlineButton[] = [],
): Promise<TelegramSendResult> {
  return postTelegramApi("sendPhoto", {
    chat_id: chatId,
    photo: photoUrl,
    caption,
    parse_mode: "HTML",
    ...buildReplyMarkup(buttons),
  });
}

export async function answerCallbackQuery(callbackQueryId: string, text?: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;
  await fetch(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      callback_query_id: callbackQueryId,
      ...(text ? { text } : {}),
    }),
  }).catch(() => undefined);
}
