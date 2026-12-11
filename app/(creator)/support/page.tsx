// Creator support center page with FAQ, Telebirr payout rules, OAuth linking help, and Telegram support links.
import Link from "next/link";
import { HelpCircle, Link2, MessageCircle, ShieldCheck, Wallet } from "lucide-react";

const faqs = [
  {
    q: "How are my clip views counted and paid?",
    a: "When you submit a clip, Eyetaye records its current view count as a baseline. At campaign settlement, only views gained after submission (final views minus baseline) above the campaign's minimum view threshold count toward your payout.",
  },
  {
    q: "Why does an approved clip show 0 ETB before the campaign ends?",
    a: "Payouts are calculated and credited atomically when the campaign closes and settles. Approved clips remain at 0 ETB until settlement runs, after which earnings appear in your Wallet.",
  },
  {
    q: "What happens if my clip is rejected?",
    a: "You can view the exact rejection reason in My Clips and submit one appeal per rejected clip from the Appeals page. If an admin overrules the rejection, your clip returns to Approved.",
  },
];

const oauthGuides = [
  {
    platform: "TikTok",
    steps: "Sign in with the TikTok account that owns the video. Only public videos published after the campaign start date from your linked account can be submitted.",
  },
  {
    platform: "Instagram Reels",
    steps: "Instagram requires a Professional (Creator or Business) account connected to a Facebook Page. Personal Instagram accounts cannot grant Reels stats permissions.",
  },
  {
    platform: "YouTube Shorts",
    steps: "Authorize the Google account that owns your YouTube channel. Submit the YouTube Shorts URL (youtube.com/shorts/... or youtu.be/...).",
  },
];

export default function SupportPage() {
  const botUsername = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME?.replace(/^@/, "");
  const supportHandle = (process.env.NEXT_PUBLIC_TELEGRAM_SUPPORT_HANDLE ?? "Eyetaye_support").replace(/^@/, "");

  return (
    <div className="space-y-8">
      <header className="border-b border-surface-border pb-6">
        <p className="text-sm font-semibold text-brand">Help Center</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-copy-primary">
          Creator Support
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-copy-secondary">
          Answers on Telebirr payouts, OAuth social account linking, clip moderation, and how to reach the Eyetaye team.
        </p>
      </header>

      <section aria-label="Telebirr payout rules" className="rounded-2xl border border-surface-border bg-surface p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-brand-dim text-brand">
            <Wallet className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-copy-primary">Telebirr Payout Rules &amp; SLA</h2>
            <p className="text-xs text-copy-muted">Fast, verified mobile money transfers in ETB</p>
          </div>
        </div>
        <ul className="mt-4 grid gap-3 text-sm text-copy-secondary sm:grid-cols-2">
          <li className="rounded-xl border border-surface-border bg-base p-4">
            <p className="font-semibold text-copy-primary">200 ETB Minimum Withdrawal</p>
            <p className="mt-1 text-xs leading-5 text-copy-muted">
              Your available wallet balance must be at least 200 ETB before requesting a Telebirr payout.
            </p>
          </li>
          <li className="rounded-xl border border-surface-border bg-base p-4">
            <p className="font-semibold text-copy-primary">Verified Ethiopian Telebirr Number</p>
            <p className="mt-1 text-xs leading-5 text-copy-muted">
              Set your active 09... or 07... Telebirr phone number in{" "}
              <Link href="/profile" className="font-semibold text-brand underline underline-offset-2">
                Profile
              </Link>{" "}
              before submitting clips or requesting withdrawals.
            </p>
          </li>
          <li className="rounded-xl border border-surface-border bg-base p-4">
            <p className="font-semibold text-copy-primary">24–48 Hour Processing</p>
            <p className="mt-1 text-xs leading-5 text-copy-muted">
              Admins review and send Telebirr transfers within 24–48 hours. You will receive a Telegram alert with your provider reference once paid.
            </p>
          </li>
          <li className="rounded-xl border border-surface-border bg-base p-4">
            <p className="font-semibold text-copy-primary">Automatic Reversal on Failure</p>
            <p className="mt-1 text-xs leading-5 text-copy-muted">
              If a Telebirr transfer cannot be completed, the exact amount is automatically credited back to your available balance.
            </p>
          </li>
        </ul>
      </section>

      <section aria-label="OAuth linking help" className="rounded-2xl border border-surface-border bg-surface p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-brand-dim text-brand">
            <Link2 className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-copy-primary">OAuth Social Account Linking</h2>
            <p className="text-xs text-copy-muted">Connect accounts in Profile to verify clip ownership and views</p>
          </div>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {oauthGuides.map((item) => (
            <div key={item.platform} className="rounded-xl border border-surface-border bg-base p-4">
              <h3 className="text-sm font-bold text-copy-primary">{item.platform}</h3>
              <p className="mt-2 text-xs leading-5 text-copy-muted">{item.steps}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Frequently asked questions" className="rounded-2xl border border-surface-border bg-surface p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-brand-dim text-brand">
            <HelpCircle className="size-5" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-bold text-copy-primary">Frequently Asked Questions</h2>
        </div>
        <div className="mt-4 space-y-4">
          {faqs.map((faq) => (
            <div key={faq.q} className="rounded-xl border border-surface-border bg-base p-4">
              <h3 className="text-sm font-semibold text-copy-primary">{faq.q}</h3>
              <p className="mt-1.5 text-xs leading-5 text-copy-muted">{faq.a}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Contact support" className="rounded-2xl border border-surface-border bg-surface p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-on-brand">
              <MessageCircle className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-copy-primary">Need Direct Help?</h2>
              <p className="mt-1 text-xs leading-5 text-copy-muted">
                Reach the Eyetaye creator support desk on Telegram for payout or account linking issues.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={`https://t.me/${supportHandle}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover"
            >
              <ShieldCheck className="size-4" aria-hidden="true" />
              Message @{supportHandle}
            </a>
            {botUsername ? (
              <a
                href={`https://t.me/${botUsername}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-surface-border bg-base px-4 text-sm font-semibold text-copy-primary transition-colors hover:bg-subtle"
              >
                Open @{botUsername} Bot
              </a>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
