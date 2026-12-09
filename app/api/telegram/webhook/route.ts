import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { formatEtb } from "@/lib/utils";
import { verifyTelegramLinkToken } from "@/lib/auth/telegram-link";
import { answerCallbackQuery, sendTelegramMessage, type TelegramInlineButton } from "@/lib/telegram/client";
import { escapeTelegramHtml } from "@/lib/telegram/escape-html";

const telegramUpdateSchema = z.object({
  message: z.object({
    chat: z.object({ id: z.union([z.number(), z.string()]) }),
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

function getQuickActionButtons(): TelegramInlineButton[] {
  return [
    { text: "Campaigns", callback_data: "/campaigns" },
    { text: "Earnings", callback_data: "/earnings" },
    { text: "Clip Status", callback_data: "/status" },
    { text: "Help", callback_data: "/help" },
  ];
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
      await sendTelegramMessage(chatId, "This Telegram link is invalid or has expired. Please generate a new link from your EYETAYE profile.");
      return NextResponse.json({ ok: true });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.role !== "CREATOR") {
      await sendTelegramMessage(chatId, "This link is available only for an EYETAYE creator account.");
      return NextResponse.json({ ok: true });
    }

    const existingOwner = await prisma.user.findUnique({ where: { telegramChatId: chatId } });
    if (existingOwner && existingOwner.id !== userId) {
      await sendTelegramMessage(chatId, "This Telegram account is already linked to another EYETAYE account.");
      return NextResponse.json({ ok: true });
    }

    await prisma.user.update({
      where: { id: userId },
      data: { telegramChatId: chatId, alertsEnabled: true },
    });
    await sendTelegramMessage(
      chatId,
      "Welcome to EYETAYE! Your Telegram account is now linked and campaign alerts are enabled.",
      getQuickActionButtons(),
    );
    return NextResponse.json({ ok: true });
  }

  const user = await prisma.user.findUnique({ where: { telegramChatId: chatId } });
  if (!user || user.role !== "CREATOR") {
    await sendTelegramMessage(chatId, "Please link your EYETAYE account first from your creator profile.");
    return NextResponse.json({ ok: true });
  }

  if (command === "/campaigns") {
    const campaigns = await prisma.campaign.findMany({
      where: { status: "LIVE" },
      orderBy: { isFeatured: "desc" },
      take: 5,
    });

    if (campaigns.length === 0) {
      await sendTelegramMessage(chatId, "There are no live campaigns right now.");
      return NextResponse.json({ ok: true });
    }

    const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
    for (const campaign of campaigns) {
      const rate = campaign.cpmSantim
        ? `Earn ${formatEtb(campaign.cpmSantim)} per 1,000 verified views`
        : campaign.flatFeeSantim > 0
          ? `Flat fee ${formatEtb(campaign.flatFeeSantim)} per approved post`
          : "Reward details available on the campaign page";
      await sendTelegramMessage(chatId, `<b>${escapeTelegramHtml(campaign.title)}</b>\n${rate}`, [
        { text: "View Campaign", url: `${appUrl}/campaigns/${encodeURIComponent(campaign.id)}` },
      ]);
    }
    return NextResponse.json({ ok: true });
  }

  if (command === "/earnings") {
    const [creatorEarnings, payoutDebits, payoutReversals, paidWithdrawals] = await Promise.all([
      prisma.ledgerEntry.aggregate({
        where: { userId: user.id, entryType: "CREATOR_EARNING" },
        _sum: { amountSantim: true },
      }),
      prisma.ledgerEntry.aggregate({
        where: { userId: user.id, entryType: "PAYOUT_DEBIT" },
        _sum: { amountSantim: true },
      }),
      prisma.ledgerEntry.aggregate({
        where: { userId: user.id, entryType: "PAYOUT_REVERSAL" },
        _sum: { amountSantim: true },
      }),
      prisma.withdrawalRequest.aggregate({
        where: { userId: user.id, status: "PAID" },
        _sum: { amountSantim: true },
      }),
    ]);

    const available =
      (creatorEarnings._sum.amountSantim ?? 0) +
      (payoutDebits._sum.amountSantim ?? 0) +
      (payoutReversals._sum.amountSantim ?? 0);
    const totalPaid = paidWithdrawals._sum.amountSantim ?? 0;

    await sendTelegramMessage(
      chatId,
      `Available Balance: ${formatEtb(Math.max(0, available))}\nTotal Paid: ${formatEtb(totalPaid)}`,
      [
        { text: "Open Wallet", url: `${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}/wallet` },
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
              `• <b>${escapeTelegramHtml(item.campaign.title)}</b> — ${item.status} (${(item.latestViews ?? 0).toLocaleString("en-ET")} views)`,
          )
          .join("\n")
      : "No clips submitted yet.";

    await sendTelegramMessage(
      chatId,
      `<b>Your Clip Status</b>\nPending: ${pendingCount} · Approved: ${approvedCount} · Rejected: ${rejectedCount}\n\n<b>Recent Clips</b>\n${recentLines}`,
      [
        { text: "View Clips", url: `${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}/clips` },
        { text: "Campaigns", callback_data: "/campaigns" },
      ],
    );
    return NextResponse.json({ ok: true });
  }

  if (command === "/alerts") {
    const nextEnabled = !user.alertsEnabled;
    await prisma.user.update({
      where: { id: user.id },
      data: { alertsEnabled: nextEnabled },
    });
    await sendTelegramMessage(
      chatId,
      nextEnabled
        ? "Campaign alerts are now <b>enabled</b>."
        : "Campaign alerts are now <b>paused</b>. Use /alerts anytime to re-enable.",
      getQuickActionButtons(),
    );
    return NextResponse.json({ ok: true });
  }

  if (command === "/help") {
    await sendTelegramMessage(
      chatId,
      "<b>EYETAYE Bot Commands</b>\n/campaigns — Browse live campaigns\n/earnings — Check available balance & payouts\n/status — View your recent clip statuses\n/alerts — Toggle campaign alerts on/off\n/stop — Pause campaign alerts",
      getQuickActionButtons(),
    );
    return NextResponse.json({ ok: true });
  }

  if (command === "/stop") {
    await prisma.user.update({
      where: { id: user.id },
      data: { alertsEnabled: false },
    });
    await sendTelegramMessage(chatId, "Campaign alerts are now disabled. Send /start to re-enable them.");
    return NextResponse.json({ ok: true });
  }

  await sendTelegramMessage(
    chatId,
    "Unknown command. Use /help or tap a button below:",
    getQuickActionButtons(),
  );
  return NextResponse.json({ ok: true });
}
