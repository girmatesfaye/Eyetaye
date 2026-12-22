"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Mail, Save } from "lucide-react";
import { Loading } from "@/components/ui/loading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface BrandAccountPanelProps {
  workspace: {
    name: string;
    website: string | null;
    logoUrl: string | null;
    industry: string | null;
    membershipRole: string;
  };
  email: string | null;
  emailVerified: boolean;
}

export function BrandAccountPanel({
  workspace,
  email,
  emailVerified,
}: BrandAccountPanelProps) {
  const router = useRouter();
  const [name, setName] = useState(workspace.name);
  const [website, setWebsite] = useState(workspace.website ?? "");
  const [logoUrl, setLogoUrl] = useState(workspace.logoUrl ?? "");
  const [industry, setIndustry] = useState(workspace.industry ?? "");
  const [saving, setSaving] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendDone, setResendDone] = useState(false);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/brand/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, website, logoUrl, industry }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        toast.error(data?.error ?? "Unable to update workspace details.");
        return;
      }
      toast.success("Workspace details updated.");
      router.refresh();
    } catch {
      toast.error("Network error while saving workspace details.");
    } finally {
      setSaving(false);
    }
  }

  async function handleResendVerification() {
    setResending(true);
    try {
      const res = await fetch("/api/auth/resend-verification", { method: "POST" });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        toast.error(data?.error ?? "Unable to resend verification email.");
        return;
      }
      setResendDone(true);
      toast.success("Verification email sent. Check your inbox.");
    } catch {
      toast.error("Network error while sending verification email.");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-surface-border bg-surface p-6">
        <dl className="grid gap-5 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-copy-muted">Workspace</dt>
            <dd className="mt-1 font-semibold">{workspace.name}</dd>
          </div>
          <div>
            <dt className="text-sm text-copy-muted">Account email</dt>
            <dd className="mt-1 break-all font-semibold">{email ?? "Not set"}</dd>
          </div>
          <div>
            <dt className="text-sm text-copy-muted">Membership</dt>
            <dd className="mt-1 font-semibold">{workspace.membershipRole}</dd>
          </div>
          <div>
            <dt className="text-sm text-copy-muted">Email status</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-2.5">
              {emailVerified ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-state-success">
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  Verified
                </span>
              ) : (
                <>
                  <span className="font-semibold text-state-warning">Unverified</span>
                  {email ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={resending || resendDone}
                      onClick={() => void handleResendVerification()}
                      className="h-8 rounded-lg text-xs"
                    >
                      {resending ? (
                        <Loading size="xs" aria-hidden="true" />
                      ) : (
                        <Mail className="size-3.5" aria-hidden="true" />
                      )}
                      {resendDone ? "Verification sent" : "Resend verification"}
                    </Button>
                  ) : null}
                </>
              )}
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-2xl border border-surface-border bg-surface p-6">
        <h2 className="text-lg font-bold text-copy-primary">Workspace settings</h2>

        <form onSubmit={(e) => void handleSave(e)} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="brandName" className="text-xs font-semibold uppercase tracking-wider text-copy-muted">
              Company name
            </label>
            <Input
              id="brandName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              maxLength={120}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="brandIndustry" className="text-xs font-semibold uppercase tracking-wider text-copy-muted">
              Industry
            </label>
            <Input
              id="brandIndustry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="e.g. Music, E-commerce, Tech"
              maxLength={60}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="brandWebsite" className="text-xs font-semibold uppercase tracking-wider text-copy-muted">
              Website
            </label>
            <Input
              id="brandWebsite"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://example.com"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="brandLogoUrl" className="text-xs font-semibold uppercase tracking-wider text-copy-muted">
              Logo URL
            </label>
            <div className="flex items-center gap-2.5">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={`${name || "Brand"} logo preview`}
                  className="size-10 shrink-0 rounded-lg border border-surface-border bg-white object-contain p-0.5"
                />
              ) : null}
              <Input
                id="brandLogoUrl"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://example.com/logo.png"
              />
            </div>
          </div>
          <div className="sm:col-span-2 flex justify-end pt-2">
            <Button type="submit" disabled={saving} className="min-h-10 rounded-xl bg-brand text-on-brand hover:bg-brand-hover">
              {saving ? (
                <Loading size="sm" aria-hidden="true" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              Save workspace
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}

