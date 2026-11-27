type PageKey =
  | "discover"
  | "clips"
  | "wallet"
  | "profile"
  | "support"
  | "admin"
  | "adminCampaigns"
  | "moderation"
  | "withdrawals"
  | "appeals"
  | "reconciliation";

const pageTitles: Record<PageKey, string> = {
  discover: "Discover campaigns",
  clips: "My clips",
  wallet: "Wallet",
  profile: "Profile",
  support: "Support",
  admin: "Overview",
  adminCampaigns: "Campaigns",
  moderation: "Moderation queue",
  withdrawals: "Withdrawals",
  appeals: "Appeals",
  reconciliation: "Reconciliation",
};

export function SectionPlaceholder({ page }: { page: PageKey }) {
  return (
    <section className="space-y-3">
      <p className="text-xs font-bold uppercase tracking-wider text-brand">KlipET</p>
      <h1 className="text-2xl font-bold text-copy-primary sm:text-3xl">{pageTitles[page]}</h1>
      <div className="border-t border-surface-border pt-4">
        <p className="max-w-prose text-sm leading-6 text-copy-secondary">This area is being prepared.</p>
      </div>
    </section>
  );
}