import Link from "next/link";

export const instant = false;

export default function BrandCampaignsPage() {
  return (
    <div className="space-y-6">
      <header className="border-b border-surface-border pb-6">
        <p className="text-sm font-semibold text-brand">Campaign management</p>
        <h1 className="mt-2 text-3xl font-bold">Campaigns</h1>
        <p className="mt-2 text-sm leading-6 text-copy-secondary">Create, submit, and track campaigns after Feature 17 is enabled.</p>
      </header>
      <section className="rounded-2xl border border-surface-border bg-surface p-6">
        <h2 className="text-lg font-bold">Campaign creation is not enabled yet</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-copy-secondary">Your workspace is ready. Admin-created campaigns can still be reviewed and monitored until the brand campaign management workflow is complete.</p>
        <Link href="/brand" className="mt-5 inline-flex min-h-10 items-center rounded-xl border border-surface-border px-4 text-sm font-semibold hover:bg-subtle">Return to overview</Link>
      </section>
    </div>
  );
}
