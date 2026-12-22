import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { formatEtb } from "@/lib/utils";
import { verifyTelegramLinkToken } from "@/lib/auth/telegram-link";
import {
  answerCallbackQuery,
  getTelegramAppUrl,
  sendTelegramMessage,
  type TelegramInlineButton,
} from "@/lib/telegram/client";
import { sendTelegramCampaignCard } from "@/lib/telegram/campaign-card";
import { escapeTelegramHtml } from "@/lib/telegram/escape-html";

const telegramUpdateSchema = z.object({
  message: z.object({
    chat: z.object({ id: z.union([z.number(), z.string()]) }),
    from: z.object({ username: z.string().optional() }).optional(),
    text: z.string().optional(),
  }).optional(),
  callback_query: z.object({
    id: z.string(),
    data: z.string().optional(),
    message: z.object({
      chat: z.object({ id: z.union([z.number(), z.string()]) }),
    }).optional(),
  }).optional(),
});

function getCreatorQuickActionButtons(): TelegramInlineButton[] {
  return [
    { text: "Campaigns", callback_data: "/campaigns" },
    { text: "Earnings", callback_data: "/earnings" },
    { text: "Clip Status", callback_data: "/status" },
    { text: "Help", callback_data: "/help" },
  ];
}

function getStaffQuickActionButtons(): TelegramInlineButton[] {
  return [
    { text: "Toggle Alerts", callback_data: "/alerts" },
    { text: "Help", callback_data: "/help" },
  ];
}

function getQuickActionButtonsForRole(role: string): TelegramInlineButton[] {
  return role === "CREATOR" ? getCreatorQuickActionButtons() : getStaffQuickActionButtons();
}

export async function POST(request: Request) {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!expectedSecret) {
    return NextResponse.json({ error: "Telegram webhook is not configured." }, { status: 503 });
  }

  const suppliedSecret = request.headers.get("x-telegram-bot-api-secret-token");
  if (!suppliedSecret || suppliedSecret !== expectedSecret) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const parsed = telegramUpdateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: true });
  }

  const callbackQuery = parsed.data.callback_query;
  if (callbackQuery?.id) {
    void answerCallbackQuery(callbackQuery.id);
  }

  const chatIdRaw = parsed.data.message?.chat.id ?? callbackQuery?.message?.chat.id;
  const rawText = parsed.data.message?.text ?? callbackQuery?.data;
  if (!chatIdRaw || !rawText) {
    return NextResponse.json({ ok: true });
  }

  const chatId = String(chatIdRaw);
  const text = rawText.trim();
  const command = text.split(/\s+/)[0]?.toLowerCase();

  if (command === "/start") {
    const token = text.split(/\s+/)[1];
    const userId = token ? verifyTelegramLinkToken(token) : null;

    if (!userId) {
      await sendTelegramMessage(
        chatId,
        "This Telegram link is invalid or has expired. Please generate a new link from your eyeta account settings.",
      );
      return NextResponse.json({ ok: true });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || !["CREATOR", "BRAND", "ADMIN"].includes(user.role)) {
      await sendTelegramMessage(chatId, "This link is not valid for this eyeta account.");
      return NextResponse.json({ ok: true });
    }

    if (user.isBanned) {
      await sendTelegramMessage(chatId, "This eyeta account is suspended and cannot be linked.");
      return NextResponse.json({ ok: true });
    }

    const existingOwner = await prisma.user.findUnique({ where: { telegramChatId: chatId } });
    if (existingOwner && existingOwner.id !== userId) {
      await sendTelegramMessage(chatId, "This Telegram account is already linked to another eyeta account.");
      return NextResponse.json({ ok: true });
    }

    const telegramUsername = parsed.data.message?.from?.username?.trim() || undefined;
    await prisma.user.update({
      where: { id: userId },
      data: {
        telegramChatId: chatId,
        alertsEnabled: true,
        ...(telegramUsername ? { telegramUsername } : {}),
      },
    });

    const welcomeMessage =
      user.role === "CREATOR"
        ? "Welcome to eyeta! Your Telegram account is now linked and campaign alerts are enabled."
        : user.role === "ADMIN"
          ? "Welcome to eyeta Admin alerts! Your Telegram account is now linked for moderation, appeal, and campaign leftover notifications."
          : "Welcome to eyeta! Your Telegram account is now linked as an optional alert channel alongside email.";

    await sendTelegramMessage(chatId, welcomeMessage, getQuickActionButtonsForRole(user.role));
    return NextResponse.json({ ok: true });
  }

  const user = await prisma.user.findUnique({ where: { telegramChatId: chatId } });
  if (!user || !["CREATOR", "BRAND", "ADMIN"].includes(user.role)) {
    await sendTelegramMessage(chatId, "Please link your eyeta account first from your profile or settings.");
    return NextResponse.json({ ok: true });
  }

  const appUrl = getTelegramAppUrl();
  const quickActions = getQuickActionButtonsForRole(user.role);

  if (command === "/alerts") {
    const nextEnabled = !user.alertsEnabled;
    await prisma.user.update({
      where: { id: user.id },
      data: { alertsEnabled: nextEnabled },
    });
    await sendTelegramMessage(
      chatId,
      nextEnabled
        ? "Telegram alerts are now <b>enabled</b>."
        : "Telegram alerts are now <b>paused</b>. Use /alerts anytime to re-enable.",
      quickActions,
    );
    return NextResponse.json({ ok: true });
  }

  if (command === "/stop") {
    await prisma.user.update({
      where: { id: user.id },
      data: { alertsEnabled: false },
    });
    await sendTelegramMessage(chatId, "Telegram alerts are now disabled. Send /alerts anytime to re-enable them.");
    return NextResponse.json({ ok: true });
  }

  if (command === "/help") {
    const helpText =
      user.role === "CREATOR"
        ? "<b>eyeta Bot Commands</b>\n/campaigns — Browse live campaigns\n/earnings — Check your total earnings\n/status — View your recent clip statuses\n/alerts — Toggle Telegram alerts on/off\n/stop — Pause Telegram alerts"
        : "<b>eyeta Bot Commands</b>\n/alerts — Toggle Telegram alerts on/off\n/stop — Pause Telegram alerts\n/help — Show available commands";
    await sendTelegramMessage(chatId, helpText, quickActions);
    return NextResponse.json({ ok: true });
  }

  if (user.role !== "CREATOR") {
    await sendTelegramMessage(
      chatId,
      "That command is only available for creator accounts. Use /help to see your available commands.",
      quickActions,
    );
    return NextResponse.json({ ok: true });
  }

  if (command === "/campaigns") {
    const campaigns = await prisma.campaign.findMany({
      where: { status: "LIVE" },
      include: { brand: { select: { name: true } } },
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      take: 5,
    });

    if (campaigns.length === 0) {
      await sendTelegramMessage(chatId, "There are no live campaigns right now.");
      return NextResponse.json({ ok: true });
    }

    for (const campaign of campaigns) {
      await sendTelegramCampaignCard(chatId, campaign, "browse");
    }
    return NextResponse.json({ ok: true });
  }

  if (command === "/earnings") {
    const creatorEarnings = await prisma.ledgerEntry.aggregate({
      where: { userId: user.id, entryType: "CREATOR_EARNING" },
      _sum: { amountSantim: true },
    });

    const totalEarned = Math.max(0, creatorEarnings._sum.amountSantim ?? 0);

    await sendTelegramMessage(
      chatId,
      `Total Earnings: <b>${escapeTelegramHtml(formatEtb(totalEarned))}</b>`,
      [
        { text: "Open Wallet", url: `${appUrl}/wallet` },
        { text: "Clip Status", callback_data: "/status" },
      ],
    );
    return NextResponse.json({ ok: true });
  }

  if (command === "/status") {
    const [pendingCount, approvedCount, rejectedCount, recent] = await Promise.all([
      prisma.submission.count({ where: { userId: user.id, status: "PENDING_REVIEW" } }),
      prisma.submission.count({ where: { userId: user.id, status: "APPROVED" } }),
      prisma.submission.count({ where: { userId: user.id, status: "REJECTED" } }),
      prisma.submission.findMany({
        where: { userId: user.id },
        orderBy: { submittedAt: "desc" },
        take: 3,
        select: { status: true, latestViews: true, campaign: { select: { title: true } } },
      }),
    ]);

    const recentLines = recent.length
      ? recent
        .map(
          (item) =>
            `• <b>${escapeTelegramHtml(item.campaign.title)}</b> — ${escapeTelegramHtml(item.status)} (${(item.latestViews ?? 0).toLocaleString("en-ET")} views)`,
        )
        .join("\n")
      : "No clips submitted yet.";

    await sendTelegramMessage(
      chatId,
      `<b>Your Clip Status</b>\nPending: ${pendingCount} · Approved: ${approvedCount} · Rejected: ${rejectedCount}\n\n<b>Recent Clips</b>\n${recentLines}`,
      [
        { text: "View Clips", url: `${appUrl}/clips` },
        { text: "Campaigns", callback_data: "/campaigns" },
      ],
    );
    return NextResponse.json({ ok: true });
  }

  await sendTelegramMessage(
    chatId,
    "Unknown command. Use /help or tap a button below:",
    quickActions,
  );
  return NextResponse.json({ ok: true });
}
