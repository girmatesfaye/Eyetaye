"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VERIFICATION_METHODS, formatTransferChannelLabel } from "@/lib/brand/transfer-proof";
import { formatEtb } from "@/lib/utils";

type Item = {
  id: string; amountSantim: number; referenceCode: string; bankTransactionId: string | null; channel: string | null;
  receiptUrl: string | null; senderName: string | null; status: string; adminNote: string | null; createdAt: string;
  brand: { id: string; name: string };
  campaign: null | { id: string; title: string; brief: string; type: string; budgetSantim: number; cpmSantim: number | null; flatFeeSantim: number; minViews: number; capPerPostSantim: number | null; capPerCreatorSantim: number | null; maxSubsPerDay: number | null; platforms: string[]; categories: string[]; languages: string[]; assetsUrl: string | null; exampleVideoUrl: string | null; coverImageUrl: string | null; dosRules: string[]; dontsRules: string[]; requiresBioLink: boolean; bioLinkUrl: string | null; references: Array<{ id: string; label: string; url: string; position: number }>; rightsConfirmedAt: string | null; endsAt: string; status: string; reviewStatus: string };
};

// Presents submitted wallet funding beside campaign content and performs the admin's combined review.
export function BrandWalletTopUpsQueue({ campaignId }: { campaignId?: string }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [methods, setMethods] = useState<Record<string, string>>({});

  const refresh = useCallback(async () => {
    const query = campaignId ? "?campaignId=" + encodeURIComponent(campaignId) : "";
    const response = await fetch("/api/admin/brand-wallet/top-ups" + query);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Could not load funding requests.");
    setItems(data.topUps ?? []);
  }, [campaignId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh().catch((error) => toast.error(error instanceof Error ? error.message : "Could not load funding requests.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  async function act(item: Item, action: string, campaignDecision?: string) {
    setBusyId(item.id);
    try {
      const response = await fetch("/api/admin/brand-wallet/top-ups/" + encodeURIComponent(item.id) + "/review", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, verificationMethod: methods[item.id] ?? "MANUAL_CHECK", ...(campaignDecision ? { campaignDecision } : {}), ...(notes[item.id] ? { campaignNote: notes[item.id] } : {}) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not update funding request.");
      toast.success(data.publishedCampaignId ? "Payment verified and campaign approved and launched." : action === "VERIFY" ? "Payment verified and Brand Credit added." : "Funding request updated.");
      if (campaignId && action === "VERIFY") {
        router.replace("/admin/campaigns/" + encodeURIComponent(campaignId));
        router.refresh();
        return;
      }
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update funding request.");
    } finally {
      setBusyId("");
    }
  }

  if (loading) return <p className="p-6 text-sm text-copy-muted">Loading funding requests…</p>;
  return <section className="space-y-5">
    <header className="space-y-2">{campaignId ? <Link href="/admin/campaigns" className="text-sm font-semibold text-copy-secondary hover:text-brand">Back to campaigns</Link> : null}<h1 className="text-2xl font-bold">{campaignId ? "Review campaign & payment" : "Brand funding review"}</h1><p className="mt-1 text-sm text-copy-secondary">{campaignId ? "Review the campaign and verify its payment together." : "Verify each bank transfer. Linked campaign content is shown in the same review."}</p></header>
    {items.length === 0 ? <section className="rounded-2xl border border-surface-border bg-surface p-8 text-center text-sm text-copy-secondary">No submitted wallet top-ups are waiting for review.</section> : items.map((item) => <article key={item.id} className="space-y-5 rounded-2xl border border-surface-border bg-surface p-5">
      <header className="flex flex-wrap items-start justify-between gap-3"><section><h2 className="text-lg font-bold">{item.brand.name}</h2><p className="text-sm text-copy-secondary">Wallet top-up · {item.status.replaceAll("_", " ")} · {new Date(item.createdAt).toLocaleString()}</p></section><p className="font-mono text-xl font-bold tabular-nums">{formatEtb(item.amountSantim)}</p></header>
      <section className="grid gap-4 rounded-xl bg-subtle p-4 sm:grid-cols-2">
        <p className="text-sm"><strong className="text-copy-muted">Reference: </strong><strong className="font-mono">{item.referenceCode}</strong></p>
        <p className="text-sm"><strong className="text-copy-muted">Transaction: </strong><strong className="font-mono">{item.bankTransactionId ?? "Not submitted"}</strong></p>
        <p className="text-sm"><strong className="text-copy-muted">Channel: </strong>{item.channel ? formatTransferChannelLabel(item.channel) : "—"}</p>
        <p className="text-sm"><strong className="text-copy-muted">Sender: </strong>{item.senderName || "Not provided"}</p>
        {item.receiptUrl ? <p className="text-sm"><a className="font-semibold text-brand underline" href={item.receiptUrl} target="_blank" rel="noreferrer">View receipt</a></p> : <p className="text-sm text-copy-muted">No receipt attached</p>}
      </section>
      {item.campaign ? <section className="space-y-3 border-t border-surface-border pt-4">
        <header><h3 className="text-base font-bold">Campaign content: {item.campaign.title}</h3><p className="text-sm text-copy-secondary">{item.campaign.type} · {item.campaign.reviewStatus.replaceAll("_", " ")}</p></header>
        <p className="whitespace-pre-wrap text-sm">{item.campaign.brief}</p>
        <p className="text-sm text-copy-secondary">{item.campaign.platforms.join(", ")} · {formatEtb(item.campaign.budgetSantim)} budget · Rights {item.campaign.rightsConfirmedAt ? "confirmed" : "not confirmed"}</p>
        <details className="rounded-xl border border-surface-border bg-base">
          <summary className="cursor-pointer list-none px-3 py-2 text-sm font-semibold text-brand">Full campaign details</summary>
          <section className="space-y-3 border-t border-surface-border p-3">
        <dl className="grid gap-2 text-sm sm:grid-cols-2"><p><dt className="inline text-copy-muted">Categories: </dt><dd className="inline">{item.campaign.categories.join(", ") || "Any"}</dd></p><p><dt className="inline text-copy-muted">Languages: </dt><dd className="inline">{item.campaign.languages.join(", ") || "Any"}</dd></p></dl>
        <ul className="flex flex-wrap gap-3 text-sm">{item.campaign.assetsUrl ? <li><a className="text-brand underline" href={item.campaign.assetsUrl} target="_blank" rel="noreferrer">Brand assets</a></li> : null}{item.campaign.exampleVideoUrl ? <li><a className="text-brand underline" href={item.campaign.exampleVideoUrl} target="_blank" rel="noreferrer">Example video</a></li> : null}{item.campaign.coverImageUrl ? <li><a className="text-brand underline" href={item.campaign.coverImageUrl} target="_blank" rel="noreferrer">Cover image</a></li> : null}</ul>
        {item.campaign.references.length ? <section><h4 className="text-sm font-semibold">Reference materials</h4><ul className="list-inside list-disc text-sm">{item.campaign.references.map((reference) => <li key={reference.id}><a className="text-brand underline" href={reference.url} target="_blank" rel="noreferrer">{reference.label || reference.url}</a></li>)}</ul></section> : null}
        <dl className="grid gap-2 text-sm sm:grid-cols-2"><p><dt className="inline text-copy-muted">CPM: </dt><dd className="inline">{item.campaign.cpmSantim ? formatEtb(item.campaign.cpmSantim) : "—"}</dd></p><p><dt className="inline text-copy-muted">Fixed pay: </dt><dd className="inline">{formatEtb(item.campaign.flatFeeSantim)}</dd></p><p><dt className="inline text-copy-muted">Maximum per post: </dt><dd className="inline">{item.campaign.capPerPostSantim ? formatEtb(item.campaign.capPerPostSantim) : "No limit"}</dd></p><p><dt className="inline text-copy-muted">Maximum per creator: </dt><dd className="inline">{item.campaign.capPerCreatorSantim ? formatEtb(item.campaign.capPerCreatorSantim) : "No limit"}</dd></p><p><dt className="inline text-copy-muted">Ends: </dt><dd className="inline">{new Date(item.campaign.endsAt).toLocaleDateString()}</dd></p><p><dt className="inline text-copy-muted">Bio link: </dt><dd className="inline">{item.campaign.requiresBioLink ? item.campaign.bioLinkUrl : "Not required"}</dd></p></dl>
        <section className="grid gap-4 sm:grid-cols-2"><section><h4 className="text-sm font-semibold text-state-success">Do</h4><ul className="list-inside list-disc text-sm">{item.campaign.dosRules.map((rule, index) => <li key={index}>{rule}</li>)}</ul></section><section><h4 className="text-sm font-semibold text-state-error">Don’t</h4><ul className="list-inside list-disc text-sm">{item.campaign.dontsRules.map((rule, index) => <li key={index}>{rule}</li>)}</ul></section></section>
          </section>
        </details>
      </section> : <p className="text-sm text-copy-secondary">No campaign is linked; verification adds reusable Brand Credit to the wallet.</p>}
      <details className="rounded-xl border border-surface-border">
        <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">Verification details and other actions</summary>
        <section className="grid gap-3 border-t border-surface-border p-3 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-semibold">Verification method<select className="h-10 w-full rounded-xl border border-surface-border bg-base px-3" value={methods[item.id] ?? "MANUAL_CHECK"} onChange={(event) => setMethods((current) => ({ ...current, [item.id]: event.target.value }))}>{VERIFICATION_METHODS.map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}</select></label>
          <label className="space-y-1.5 text-sm font-semibold">Note for the brand<Input value={notes[item.id] ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Needed for clarification or requested changes" /></label>
          <Button variant="outline" disabled={busyId === item.id} onClick={() => void act(item, "NEEDS_CLARIFICATION")}>Request payment clarification</Button>
          <Button variant="outline" disabled={!item.campaign || busyId === item.id} onClick={() => void act(item, "VERIFY", "CHANGES_REQUESTED")}>Verify & request content changes</Button>
          <Button variant="destructive" disabled={busyId === item.id} onClick={() => void act(item, "REJECTED")}>Reject payment proof</Button>
        </section>
      </details>
      <footer className="flex flex-wrap gap-2"><Button disabled={busyId === item.id} onClick={() => void act(item, "VERIFY", item.campaign ? "APPROVED" : undefined)}>{busyId === item.id ? "Saving…" : item.campaign ? "Verify & approve campaign" : "Verify funds"}</Button></footer>
    </article>)}
  </section>;
}
