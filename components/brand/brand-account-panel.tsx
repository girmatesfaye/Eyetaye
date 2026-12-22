"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Link2,
  Mail,
  Pencil,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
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

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_LOGO_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
  "image/gif",
]);

export function BrandAccountPanel({
  workspace,
  email,
  emailVerified,
}: BrandAccountPanelProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [name, setName] = useState(workspace.name);
  const [website, setWebsite] = useState(workspace.website ?? "");
  const [logoUrl, setLogoUrl] = useState(workspace.logoUrl ?? "");
  const [industry, setIndustry] = useState(workspace.industry ?? "");
  const [saving, setSaving] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendDone, setResendDone] = useState(false);

  const brandInitial = (name || workspace.name).trim().charAt(0).toUpperCase() || "E";

  function startEditing() {
    setName(workspace.name);
    setWebsite(workspace.website ?? "");
    setLogoUrl(workspace.logoUrl ?? "");
    setIndustry(workspace.industry ?? "");
    setShowUrlInput(false);
    setIsEditing(true);
  }

  function cancelEditing() {
    setName(workspace.name);
    setWebsite(workspace.website ?? "");
    setLogoUrl(workspace.logoUrl ?? "");
    setIndustry(workspace.industry ?? "");
    setShowUrlInput(false);
    setIsEditing(false);
  }

  function handleLogoFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ALLOWED_LOGO_TYPES.has(file.type)) {
      toast.error("Please select a PNG, JPG, WebP, GIF, or SVG image.");
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      toast.error("Logo image must be 2 MB or smaller.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoUrl(reader.result);
      }
    };
    reader.onerror = () => {
      toast.error("Could not read the selected image.");
    };
    reader.readAsDataURL(file);
  }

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
      setIsEditing(false);
      setShowUrlInput(false);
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

  const displayedLogo = isEditing ? logoUrl : workspace.logoUrl ?? "";

  return (
    <section className="overflow-hidden rounded-2xl border border-surface-border bg-surface shadow-sm">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
        onChange={handleLogoFileChange}
        className="hidden"
        aria-label="Upload brand logo"
      />

      {/* Profile Header */}
      <div className="flex flex-col gap-5 border-b border-surface-border bg-subtle/40 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            {displayedLogo ? (
              <img
                src={displayedLogo}
                alt={`${name || workspace.name} logo`}
                className="size-16 rounded-2xl border border-surface-border bg-white object-contain p-1.5 shadow-sm sm:size-20"
              />
            ) : (
              <div className="grid size-16 place-items-center rounded-2xl border border-brand/20 bg-brand/12 text-2xl font-bold text-brand sm:size-20">
                {brandInitial}
              </div>
            )}

            {isEditing ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Change brand logo"
                title="Change brand logo"
                className="absolute -right-1.5 -bottom-1.5 grid size-8 place-items-center rounded-full border-2 border-surface bg-brand text-on-brand shadow-sm transition-transform hover:scale-105 hover:bg-brand-hover active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <ImagePlus className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-xl font-bold tracking-tight text-copy-primary sm:text-2xl">
              {workspace.name}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {workspace.industry ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-surface-border bg-surface px-2.5 py-0.5 text-xs font-medium text-copy-secondary">
                  <Building2 className="size-3 text-copy-muted" aria-hidden="true" />
                  {workspace.industry}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-dim px-2.5 py-0.5 text-xs font-semibold text-brand">
                <ShieldCheck className="size-3" aria-hidden="true" />
                {workspace.membershipRole}
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!isEditing ? (
            <Button
              type="button"
              variant="outline"
              onClick={startEditing}
              className="min-h-10 gap-2 rounded-xl border-surface-border bg-surface px-4 font-semibold hover:border-brand/50 hover:text-brand"
            >
              <Pencil className="size-4" aria-hidden="true" />
              Edit profile
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              disabled={saving}
              onClick={cancelEditing}
              className="min-h-10 gap-1.5 rounded-xl px-3.5 text-copy-secondary hover:bg-subtle hover:text-copy-primary"
            >
              <X className="size-4" aria-hidden="true" />
              Cancel
            </Button>
          )}
        </div>
      </div>

      {/* View Mode vs Edit Mode */}
      {!isEditing ? (
        <dl className="grid gap-6 p-6 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-copy-muted">
              Company name
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-copy-primary">
              {workspace.name}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-copy-muted">
              Industry
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-copy-primary">
              {workspace.industry || <span className="font-normal text-copy-muted">Not set</span>}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-copy-muted">
              Website
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-copy-primary">
              {workspace.website ? (
                <a
                  href={workspace.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1.5 truncate text-brand hover:underline underline-offset-4"
                >
                  <span className="truncate">{workspace.website}</span>
                  <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                </a>
              ) : (
                <span className="font-normal text-copy-muted">Not set</span>
              )}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-copy-muted">
              Account email
            </dt>
            <dd className="mt-1.5 flex flex-wrap items-center gap-2.5 text-sm">
              <span className="break-all font-semibold text-copy-primary">
                {email ?? "Not set"}
              </span>
              {emailVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-state-success/12 px-2 py-0.5 text-xs font-semibold text-state-success">
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  Verified
                </span>
              ) : (
                <span className="inline-flex items-center gap-2">
                  <span className="rounded-full bg-state-warning/15 px-2 py-0.5 text-xs font-semibold text-state-warning">
                    Unverified
                  </span>
                  {email ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={resending || resendDone}
                      onClick={() => void handleResendVerification()}
                      className="h-7 rounded-lg px-2.5 text-xs"
                    >
                      {resending ? (
                        <Loading size="xs" aria-hidden="true" />
                      ) : (
                        <Mail className="size-3" aria-hidden="true" />
                      )}
                      {resendDone ? "Sent" : "Resend"}
                    </Button>
                  ) : null}
                </span>
              )}
            </dd>
          </div>
        </dl>
      ) : (
        <form onSubmit={(e) => void handleSave(e)} className="space-y-6 p-6">
          {/* Logo Upload Control */}
          <div className="rounded-xl border border-dashed border-surface-border bg-base/60 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-copy-primary">Brand logo</p>
                <p className="mt-0.5 text-xs text-copy-muted">
                  PNG, JPG, WebP, GIF, or SVG — max 2 MB.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 gap-1.5 rounded-lg bg-surface text-xs font-semibold"
                >
                  <ImagePlus className="size-3.5" aria-hidden="true" />
                  {logoUrl ? "Replace image" : "Upload image"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowUrlInput((prev) => !prev)}
                  className="h-9 gap-1.5 rounded-lg text-xs text-copy-secondary hover:bg-subtle hover:text-copy-primary"
                >
                  <Link2 className="size-3.5" aria-hidden="true" />
                  {showUrlInput ? "Hide URL" : "Use URL"}
                </Button>
                {logoUrl ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setLogoUrl("")}
                    className="h-9 gap-1.5 rounded-lg text-xs text-error hover:bg-error/10 hover:text-error"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    Remove
                  </Button>
                ) : null}
              </div>
            </div>

            {showUrlInput ? (
              <div className="mt-3 space-y-1.5 border-t border-surface-border pt-3">
                <label
                  htmlFor="brandLogoUrl"
                  className="text-xs font-semibold uppercase tracking-wider text-copy-muted"
                >
                  Logo image URL
                </label>
                <Input
                  id="brandLogoUrl"
                  value={logoUrl.startsWith("data:") ? "" : logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://example.com/logo.png"
                  className="h-10 rounded-xl bg-surface"
                />
              </div>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="brandName"
                className="text-xs font-semibold uppercase tracking-wider text-copy-muted"
              >
                Company name
              </label>
              <Input
                id="brandName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={120}
                className="h-11 rounded-xl bg-base"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="brandIndustry"
                className="text-xs font-semibold uppercase tracking-wider text-copy-muted"
              >
                Industry
              </label>
              <Input
                id="brandIndustry"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="e.g. Music, E-commerce, Tech"
                maxLength={60}
                className="h-11 rounded-xl bg-base"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="brandWebsite"
                className="text-xs font-semibold uppercase tracking-wider text-copy-muted"
              >
                Website
              </label>
              <Input
                id="brandWebsite"
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://example.com"
                className="h-11 rounded-xl bg-base"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-surface-border pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={cancelEditing}
              className="min-h-10 rounded-xl border-surface-border bg-surface px-4 font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="min-h-10 gap-2 rounded-xl bg-brand px-5 font-semibold text-on-brand hover:bg-brand-hover"
            >
              {saving ? (
                <Loading size="sm" aria-hidden="true" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              Save changes
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

