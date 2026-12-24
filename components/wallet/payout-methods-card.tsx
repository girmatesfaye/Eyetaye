"use client";

import { useState, type FormEvent } from "react";
import { Building2, Plus, Smartphone, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ETHIOPIAN_BANKS,
  PAYOUT_PROVIDER_LABELS,
  PAYOUT_PROVIDERS,
  type PayoutProviderValue,
} from "@/lib/ledger/payout-validation";
import type { WalletPayoutMethodItem } from "@/lib/ledger/wallet";

interface PayoutMethodsCardProps {
  methods: WalletPayoutMethodItem[];
  onChanged: () => void | Promise<void>;
}

export function PayoutMethodsCard({ methods, onChanged }: PayoutMethodsCardProps) {
  const [showForm, setShowForm] = useState(false);
  const [provider, setProvider] = useState<PayoutProviderValue>("TELEBIRR");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [bankCode, setBankCode] = useState<string>(ETHIOPIAN_BANKS[0].code);
  const [label, setLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/wallet/payout-methods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          accountName,
          accountNumber,
          bankCode: provider === "BANK" ? bankCode : null,
          label: label.trim() || null,
        }),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(data?.error ?? "Could not save payout method.");
        return;
      }
      setAccountName("");
      setAccountNumber("");
      setLabel("");
      setShowForm(false);
      await onChanged();
    } catch {
      setError("Network error while saving payout method.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSetDefault(id: string) {
    setBusyId(id);
    setError(null);
    try {
      const response = await fetch(`/api/wallet/payout-methods/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isDefault: true }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "Could not update default payout method.");
        return;
      }
      await onChanged();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    setError(null);
    try {
      const response = await fetch(`/api/wallet/payout-methods/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "Could not remove payout method.");
        return;
      }
      await onChanged();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-copy-primary">Payout Methods</h2>
          <p className="text-xs text-copy-muted">
            Add a Telebirr, M-PESA, or Ethiopian bank account for withdrawals (0% creator fee).
          </p>
        </div>
        <Button
          type="button"
          variant={showForm ? "outline" : "default"}
          size="sm"
          className="min-h-9 rounded-xl"
          onClick={() => {
            setError(null);
            setShowForm((prev) => !prev);
          }}
        >
          <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
          {showForm ? "Cancel" : "Add method"}
        </Button>
      </div>

      {error && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
          {error}
        </p>
      )}

      {showForm && (
        <form
          onSubmit={handleAdd}
          className="space-y-4 rounded-xl border border-border-subtle bg-elevated p-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="payout-provider" className="text-sm font-medium text-copy-primary">Provider</label>
              <select
                id="payout-provider"
                value={provider}
                onChange={(event) => setProvider(event.target.value as PayoutProviderValue)}
                className="flex h-10 w-full rounded-xl border border-border-subtle bg-surface px-3 text-sm text-copy-primary outline-none focus:border-brand"
              >
                {PAYOUT_PROVIDERS.map((item) => (
                  <option key={item} value={item}>
                    {PAYOUT_PROVIDER_LABELS[item]}
                  </option>
                ))}
              </select>
            </div>

            {provider === "BANK" && (
              <div className="space-y-1.5">
                <label htmlFor="payout-bank" className="text-sm font-medium text-copy-primary">Bank</label>
                <select
                  id="payout-bank"
                  value={bankCode}
                  onChange={(event) => setBankCode(event.target.value)}
                  className="flex h-10 w-full rounded-xl border border-border-subtle bg-surface px-3 text-sm text-copy-primary outline-none focus:border-brand"
                >
                  {ETHIOPIAN_BANKS.map((bank) => (
                    <option key={bank.code} value={bank.code}>
                      {bank.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="payout-account-name" className="text-sm font-medium text-copy-primary">Account holder name</label>
              <Input
                id="payout-account-name"
                value={accountName}
                onChange={(event) => setAccountName(event.target.value)}
                placeholder="Full name as registered"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="payout-account-number" className="text-sm font-medium text-copy-primary">
                {provider === "BANK" ? "Bank account number" : "Mobile number"}
              </label>
              <Input
                id="payout-account-number"
                value={accountNumber}
                onChange={(event) => setAccountNumber(event.target.value)}
                placeholder={provider === "BANK" ? "1000123456789" : "0912345678"}
                required
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="payout-label" className="text-sm font-medium text-copy-primary">Label (optional)</label>
              <Input
                id="payout-label"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="e.g. Primary Telebirr"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={saving} className="min-h-10 rounded-xl">
              {saving ? "Saving…" : "Save payout method"}
            </Button>
          </div>
        </form>
      )}

      {methods.length === 0 ? (
        <div className="rounded-xl border border-border-subtle bg-elevated px-4 py-6 text-center text-sm text-copy-secondary">
          No payout methods saved yet. Add a Telebirr, M-PESA, or bank account to withdraw your earnings.
        </div>
      ) : (
        <div className="space-y-2.5">
          {methods.map((method) => {
            const Icon = method.provider === "BANK" ? Building2 : Smartphone;
            const bankName =
              method.provider === "BANK"
                ? ETHIOPIAN_BANKS.find((bank) => bank.code === method.bankCode)?.name
                : null;
            return (
              <div
                key={method.id}
                className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-elevated p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand/15 text-brand">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-copy-primary">
                      <span>{method.label ?? PAYOUT_PROVIDER_LABELS[method.provider]}</span>
                      {method.isDefault && (
                        <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[11px] font-semibold text-brand">
                          Default
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-copy-secondary">
                      {method.accountName} · {bankName ? `${bankName} · ` : ""}
                      <span className="font-mono tabular-nums">{method.maskedAccountNumber}</span>
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {!method.isDefault && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyId === method.id}
                      onClick={() => void handleSetDefault(method.id)}
                      className="min-h-9 rounded-xl"
                    >
                      <Star className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      Set default
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyId === method.id}
                    onClick={() => void handleDelete(method.id)}
                    aria-label="Remove payout method"
                    className="min-h-9 rounded-xl text-danger hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

