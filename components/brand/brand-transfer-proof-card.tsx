// Client component allowing brands to submit, upload, and track manual bank transfer proofs.
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  LoaderCircle,
  ReceiptText,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  formatTransferChannelLabel,
  isSafeHttpUrl,
  TRANSFER_CHANNELS,
} from "@/lib/brand/transfer-proof";
import { cn, formatEtb } from "@/lib/utils";

// Serialized shape of a brand-submitted manual transfer proof.
export interface BrandTransferProofData {
  id: string;
  channel: string;
  bankTransactionId: string;
  receiptUrl: string | null;
  senderName: string | null;
  amountSantim: number;
  status: "SUBMITTED" | "NEEDS_CLARIFICATION" | "VERIFIED" | "REJECTED";
  adminNote: string | null;
  verificationMethod: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// Maps transfer proof status codes to user-friendly labels and badge styles.
function getProofStatusMeta(status: BrandTransferProofData["status"]) {
  switch (status) {
    case "VERIFIED":
      return {
        label: "Verified",
        className: "border-state-success/40 bg-state-success/10 text-state-success",
      };
    case "NEEDS_CLARIFICATION":
      return {
        label: "Clarification requested",
        className: "border-state-warning/40 bg-state-warning/10 text-state-warning",
      };
    case "REJECTED":
      return {
        label: "Rejected",
        className: "border-state-error/40 bg-state-error/10 text-state-error",
      };
    default:
      return {
        label: "Proof submitted — under review",
        className: "border-brand/40 bg-brand-dim text-brand",
      };
  }
}

// Renders the transfer proof submission form and live verification status card for a campaign.
export function BrandTransferProofCard({
  campaignId,
  budgetSantim,
  initialProof,
}: {
  campaignId: string;
  budgetSantim: number;
  initialProof: BrandTransferProofData | null;
}) {
  const router = useRouter();
  const [proof, setProof] = useState<BrandTransferProofData | null>(initialProof);
  const [editing, setEditing] = useState(
    !initialProof ||
      initialProof.status === "NEEDS_CLARIFICATION" ||
      initialProof.status === "REJECTED",
  );
  const [channel, setChannel] = useState<string>(initialProof?.channel ?? "CBE");
  const [bankTransactionId, setBankTransactionId] = useState(
    initialProof?.bankTransactionId ?? "",
  );
  const [senderName, setSenderName] = useState(initialProof?.senderName ?? "");
  const [receiptUrl, setReceiptUrl] = useState(initialProof?.receiptUrl ?? "");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Uploads a receipt image or PDF to Vercel Blob and populates the receipt URL field.
  async function handleReceiptUpload(file: File | null) {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", "receipt");
      const res = await fetch("/api/brand/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        url?: string;
      } | null;
      if (!res.ok || !data?.url) {
        setError(data?.error ?? "Unable to upload receipt file.");
        return;
      }
      setReceiptUrl(data.url);
    } catch {
      setError("Network error while uploading receipt.");
    } finally {
      setUploading(false);
    }
  }

  // Submits or updates the brand's unique bank transaction ID and receipt proof.
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch(
        `/api/brand/campaigns/${encodeURIComponent(campaignId)}/transfer-proof`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            channel,
            bankTransactionId,
            receiptUrl: receiptUrl.trim() || null,
            senderName: senderName.trim() || null,
          }),
        },
      );
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        transferProof?: BrandTransferProofData;
      } | null;
      if (!res.ok || !data?.transferProof) {
        setError(data?.error ?? "Unable to submit transfer proof.");
        return;
      }
      setProof(data.transferProof);
      setEditing(false);
      setSuccessMessage("Transfer proof submitted. An admin will verify it shortly.");
      router.refresh();
    } catch {
      setError("Network error while submitting transfer proof.");
    } finally {
      setSubmitting(false);
    }
  }

  const statusMeta = proof ? getProofStatusMeta(proof.status) : null;

  return (
    <div className="border-t border-border-subtle pt-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ReceiptText className="size-4 text-brand" aria-hidden="true" />
          <h3 className="text-sm font-bold text-copy-primary">
            Submit transfer proof
          </h3>
        </div>
        {statusMeta ? (
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-0.5 text-xs font-semibold",
              statusMeta.className,
            )}
          >
            {proof?.status === "VERIFIED" ? (
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
            ) : proof?.status === "SUBMITTED" ? (
              <Clock className="size-3.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="size-3.5" aria-hidden="true" />
            )}
            {statusMeta.label}
          </span>
        ) : null}
      </div>

      {proof?.adminNote &&
      (proof.status === "NEEDS_CLARIFICATION" || proof.status === "REJECTED") ? (
        <div className="rounded-xl border border-state-warning/40 bg-state-warning/10 p-3 text-xs text-copy-primary">
          <p className="font-semibold">Admin feedback</p>
          <p className="mt-1 text-copy-secondary">{proof.adminNote}</p>
        </div>
      ) : null}

      {successMessage ? (
        <div className="rounded-xl border border-state-success/40 bg-state-success/10 p-3 text-xs font-medium text-state-success">
          {successMessage}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-state-error/40 bg-state-error/10 p-3 text-xs font-medium text-state-error">
          {error}
        </div>
      ) : null}

      {proof && !editing ? (
        <div className="rounded-xl border border-border-subtle bg-base p-4 space-y-3 text-xs">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-copy-muted">Channel</dt>
              <dd className="mt-0.5 font-semibold text-copy-primary">
                {formatTransferChannelLabel(proof.channel)}
              </dd>
            </div>
            <div>
              <dt className="text-copy-muted">Bank transaction / FT ID</dt>
              <dd className="mt-0.5 font-mono font-semibold text-copy-primary">
                {proof.bankTransactionId}
              </dd>
            </div>
            <div>
              <dt className="text-copy-muted">Expected amount</dt>
              <dd className="mt-0.5 font-mono font-semibold text-copy-primary">
                {formatEtb(budgetSantim)}
              </dd>
            </div>
            {proof.senderName ? (
              <div>
                <dt className="text-copy-muted">Sender name</dt>
                <dd className="mt-0.5 font-semibold text-copy-primary">
                  {proof.senderName}
                </dd>
              </div>
            ) : null}
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {isSafeHttpUrl(proof.receiptUrl) ? (
              <a
                href={proof.receiptUrl!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"
              >
                <ExternalLink className="size-3.5" aria-hidden="true" />
                View submitted receipt
              </a>
            ) : (
              <span className="text-copy-muted">No receipt link attached</span>
            )}

            {proof.status !== "VERIFIED" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-xl"
                onClick={() => setEditing(true)}
              >
                Update proof
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-copy-secondary">
                Bank / Payment channel
              </span>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-base px-3 py-2 text-sm text-copy-primary"
              >
                {TRANSFER_CHANNELS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-copy-secondary">
                Bank Transaction / FT ID *
              </span>
              <input
                type="text"
                required
                minLength={4}
                maxLength={80}
                placeholder="e.g. FT24345ABC12 or Telebirr Ref"
                value={bankTransactionId}
                onChange={(e) => setBankTransactionId(e.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-base px-3 py-2 font-mono text-sm text-copy-primary"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-copy-secondary">
                Sender / Account name (optional)
              </span>
              <input
                type="text"
                maxLength={120}
                placeholder="Name on sending bank account"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-base px-3 py-2 text-sm text-copy-primary"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-copy-secondary">
                Receipt link or upload (optional)
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  placeholder="https://... bank receipt URL"
                  value={receiptUrl}
                  onChange={(e) => setReceiptUrl(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-border-subtle bg-base px-3 py-2 text-sm text-copy-primary"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-subtle bg-base px-3 py-2 text-xs font-semibold text-copy-primary hover:bg-subtle">
                  {uploading ? (
                    <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="size-3.5" aria-hidden="true" />
                  )}
                  <span>{uploading ? "Uploading" : "Upload"}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
                    className="sr-only"
                    disabled={uploading}
                    onChange={(e) => void handleReceiptUpload(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-[11px] text-copy-muted">
              Each transaction ID can only be used once. Include{" "}
              <span className="font-mono font-semibold text-copy-primary">
                {formatEtb(budgetSantim)}
              </span>{" "}
              in your transfer.
            </p>
            <div className="flex items-center gap-2">
              {proof ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="rounded-xl"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </Button>
              ) : null}
              <Button
                type="submit"
                size="sm"
                disabled={submitting || uploading}
                className="rounded-xl"
              >
                {submitting ? (
                  <>
                    <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                    Submitting...
                  </>
                ) : proof ? (
                  "Resubmit proof"
                ) : (
                  "Submit transfer proof"
                )}
              </Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

