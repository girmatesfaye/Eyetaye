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

export async function sendTelegramMessage(
  chatId: string,
  text: string,
  buttons: TelegramInlineButton[] = [],
): Promise<TelegramSendResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    return { ok: false, blocked: false, error: "Telegram bot is not configured." };
  }

  const payload = {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    ...(buttons.length
      ? {
          reply_markup: {
            inline_keyboard: [
              buttons.map((button) =>
                "url" in button
                  ? { text: button.text, url: button.url }
                  : { text: button.text, callback_data: button.callback_data },
              ),
            ],
          },
        }
      : {}),
  };

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  let body: { ok?: boolean; description?: string; parameters?: { retry_after?: number } } = {};
  try {
    body = await response.json() as typeof body;
  } catch {
    body = {};
  }

  const blocked = response.status === 403 || /forbidden|bot was blocked|chat not found/i.test(body.description ?? "");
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
