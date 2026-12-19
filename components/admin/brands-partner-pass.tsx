"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Link2, Plus, Search, ShieldOff, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface AdminBrandPartnerPassRow {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  isAgency: boolean;
  unfundedCampaignCredits: number;
  unfundedAccessExpiresAt: string | null;
  hasActiveAccess: boolean;
  activeUnfundedCampaignsCount: number;
  totalUnfundedCampaignsCount: number;
  createdAt: string;
}

export interface AdminUnfundedCodeRow {
  id: string;
  code: string;
  creditsGranted: number;
  maxRedemptions: number;
  usedCount: number;
  expiresAt: string | null;
  brandId: string | null;
  brand: { id: string; name: string } | null;
  isRevoked: boolean;
  createdByAdminId: string;
  createdAt: string;
}

function formatDate(iso: string | null): string {
  if (!iso) return "No expiry";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getCodeStatus(code: AdminUnfundedCodeRow): {
  label: string;
  variant: "default" | "secondary" | "destructive" | "outline";
} {
  if (code.isRevoked) return { label: "Revoked", variant: "destructive" };
  if (code.usedCount >= code.maxRedemptions) return { label: "Exhausted", variant: "secondary" };
  if (code.expiresAt && new Date(code.expiresAt) <= new Date()) {
    return { label: "Expired", variant: "outline" };
  }
  return { label: "Active", variant: "default" };
}

export function BrandsPartnerPass({
  initialBrands,
  initialCodes,
}: {
  initialBrands: AdminBrandPartnerPassRow[];
  initialCodes: AdminUnfundedCodeRow[];
}) {
  const [brands, setBrands] = useState<AdminBrandPartnerPassRow[]>(initialBrands);
  const [codes, setCodes] = useState<AdminUnfundedCodeRow[]>(initialCodes);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [updatingBrandId, setUpdatingBrandId] = useState<string | null>(null);
  const [grantAmounts, setGrantAmounts] = useState<Record<string, string>>({});
  const [grantExpiries, setGrantExpiries] = useState<Record<string, string>>({});

  // Code creation form state
  const [newCode, setNewCode] = useState("");
  const [newCreditsGranted, setNewCreditsGranted] = useState("1");
  const [newMaxRedemptions, setNewMaxRedemptions] = useState("1");
  const [newExpiresAt, setNewExpiresAt] = useState("");
  const [newBrandId, setNewBrandId] = useState("");
  const [isCreatingCode, setIsCreatingCode] = useState(false);
  const [revokingCodeId, setRevokingCodeId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fetchBrands = useCallback(async (query: string) => {
    setIsSearching(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      const res = await fetch(`/api/admin/brands${params.toString() ? `?${params.toString()}` : ""}`, {
        cache: "no-store",
      });
      const payload = (await res.json().catch(() => null)) as {
        brands?: AdminBrandPartnerPassRow[];
        error?: string;
      } | null;
      if (!res.ok || !payload?.brands) {
        toast.error(payload?.error ?? "Failed to load brands.");
        return;
      }
      setBrands(payload.brands);
    } catch {
      toast.error("Network error while searching brands.");
    } finally {
      setIsSearching(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchBrands(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, fetchBrands]);

  async function updateBrandAccess(
    brandId: string,
    body: { creditsDelta?: number; credits?: number; expiresAt?: string | null; revoke?: boolean },
    successMessage: string,
  ) {
    setUpdatingBrandId(brandId);
    try {
      const res = await fetch(`/api/admin/brands/${brandId}/unfunded-access`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await res.json().catch(() => null)) as {
        brand?: {
          id: string;
          unfundedCampaignCredits: number;
          unfundedAccessExpiresAt: string | null;
          hasActiveAccess: boolean;
        };
        error?: string;
      } | null;

      if (!res.ok || !payload?.brand) {
        toast.error(payload?.error ?? "Failed to update brand access.");
        return;
      }

      setBrands((prev) =>
        prev.map((row) =>
          row.id === brandId
            ? {
                ...row,
                unfundedCampaignCredits: payload.brand!.unfundedCampaignCredits,
                unfundedAccessExpiresAt: payload.brand!.unfundedAccessExpiresAt,
                hasActiveAccess: payload.brand!.hasActiveAccess,
              }
            : row,
        ),
      );
      toast.success(successMessage);
    } catch {
      toast.error("Network error while updating brand access.");
    } finally {
      setUpdatingBrandId(null);
    }
  }

  async function handleCustomGrant(brand: AdminBrandPartnerPassRow) {
    const delta = Number.parseInt(grantAmounts[brand.id] ?? "1", 10);
    if (!Number.isFinite(delta) || delta < 1) {
      toast.error("Enter a positive number of credits to grant.");
      return;
    }
    const expiryDateStr = grantExpiries[brand.id]?.trim() ?? "";
    const expiresAt = expiryDateStr ? new Date(`${expiryDateStr}T23:59:59.999Z`).toISOString() : undefined;

    await updateBrandAccess(
      brand.id,
      {
        creditsDelta: delta,
        ...(expiresAt !== undefined ? { expiresAt } : {}),
      },
      `Granted +${delta} Partner Pass credit${delta === 1 ? "" : "s"} to ${brand.name}.`,
    );
  }

  async function handleCreateCode(event: React.FormEvent) {
    event.preventDefault();
    const creditsGranted = Number.parseInt(newCreditsGranted, 10);
    const maxRedemptions = Number.parseInt(newMaxRedemptions, 10);

    if (!Number.isFinite(creditsGranted) || creditsGranted < 1) {
      toast.error("Credits granted must be at least 1.");
      return;
    }
    if (!Number.isFinite(maxRedemptions) || maxRedemptions < 1) {
      toast.error("Max redemptions must be at least 1.");
      return;
    }

    setIsCreatingCode(true);
    try {
      const res = await fetch("/api/admin/unfunded-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(newCode.trim() ? { code: newCode.trim().toUpperCase() } : {}),
          creditsGranted,
          maxRedemptions,
          expiresAt: newExpiresAt ? new Date(`${newExpiresAt}T23:59:59.999Z`).toISOString() : null,
          brandId: newBrandId || null,
        }),
      });
      const payload = (await res.json().catch(() => null)) as {
        code?: AdminUnfundedCodeRow;
        error?: string;
      } | null;

      if (!res.ok || !payload?.code) {
        toast.error(payload?.error ?? "Failed to create Partner Pass code.");
        return;
      }

      setCodes((prev) => [payload.code!, ...prev]);
      setNewCode("");
      setNewCreditsGranted("1");
      setNewMaxRedemptions("1");
      setNewExpiresAt("");
      setNewBrandId("");
      toast.success(`Created Partner Pass code ${payload.code.code}.`);
    } catch {
      toast.error("Network error while creating Partner Pass code.");
    } finally {
      setIsCreatingCode(false);
    }
  }

  async function handleRevokeCode(code: AdminUnfundedCodeRow) {
    setRevokingCodeId(code.id);
    try {
      const res = await fetch(`/api/admin/unfunded-codes/${code.id}`, {
        method: "DELETE",
      });
      const payload = (await res.json().catch(() => null)) as {
        code?: AdminUnfundedCodeRow;
        error?: string;
      } | null;

      if (!res.ok || !payload?.code) {
        toast.error(payload?.error ?? "Failed to revoke Partner Pass code.");
        return;
      }

      setCodes((prev) => prev.map((row) => (row.id === code.id ? payload.code! : row)));
      toast.success(`Revoked ${code.code}.`);
    } catch {
      toast.error("Network error while revoking code.");
    } finally {
      setRevokingCodeId(null);
    }
  }

  async function copyToClipboard(text: string, key: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(`${label} copied to clipboard.`);
      setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1800);
    } catch {
      toast.error("Failed to copy to clipboard.");
    }
  }

  function buildMagicLink(code: string): string {
    if (typeof window === "undefined") return `/brand/account?pass=${encodeURIComponent(code)}`;
    return `${window.location.origin}/brand/account?pass=${encodeURIComponent(code)}`;
  }

  return (
    <Tabs defaultValue="brands" className="space-y-6">
      <TabsList>
        <TabsTrigger value="brands">Brands & Credits ({brands.length})</TabsTrigger>
        <TabsTrigger value="codes">Partner Pass Codes ({codes.length})</TabsTrigger>
      </TabsList>

      <TabsContent value="brands" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-copy-muted" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search brands by name, industry, or website…"
              className="pl-9"
              aria-label="Search brands"
            />
          </div>
          {isSearching ? <span className="text-xs text-copy-muted">Searching…</span> : null}
        </div>

        {brands.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-copy-muted">
              No brands matched your search.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {brands.map((brand) => {
              const isBusy = updatingBrandId === brand.id;
              return (
                <Card key={brand.id} className="border-surface-border bg-surface">
                  <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold text-copy-primary">{brand.name}</h2>
                        {brand.isAgency ? <Badge variant="secondary">Agency</Badge> : null}
                        <Badge variant={brand.hasActiveAccess ? "default" : "outline"}>
                          {brand.hasActiveAccess ? "Partner Pass Active" : "No Active Pass"}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-copy-secondary">
                        <span>
                          Credits: <strong className="text-copy-primary">{brand.unfundedCampaignCredits}</strong>
                        </span>
                        <span>Expiry: {formatDate(brand.unfundedAccessExpiresAt)}</span>
                        <span>
                          Community (Unfunded) campaigns: {brand.activeUnfundedCampaignsCount} active /{" "}
                          {brand.totalUnfundedCampaignsCount} total
                        </span>
                      </div>
                      {brand.industry || brand.website ? (
                        <p className="truncate text-xs text-copy-muted">
                          {[brand.industry, brand.website].filter(Boolean).join(" · ")}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() =>
                          void updateBrandAccess(
                            brand.id,
                            { creditsDelta: 1 },
                            `Granted +1 credit to ${brand.name}.`,
                          )
                        }
                      >
                        <Plus className="mr-1 size-3.5" />1 Credit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() =>
                          void updateBrandAccess(
                            brand.id,
                            { creditsDelta: 3 },
                            `Granted +3 credits to ${brand.name}.`,
                          )
                        }
                      >
                        <Plus className="mr-1 size-3.5" />3 Credits
                      </Button>

                      <div className="flex items-center gap-1.5">
                        <Input
                          type="number"
                          min={1}
                          max={100}
                          value={grantAmounts[brand.id] ?? "1"}
                          onChange={(e) =>
                            setGrantAmounts((prev) => ({ ...prev, [brand.id]: e.target.value }))
                          }
                          className="h-8 w-16 text-xs"
                          aria-label={`Custom credits for ${brand.name}`}
                        />
                        <Input
                          type="date"
                          value={grantExpiries[brand.id] ?? ""}
                          onChange={(e) =>
                            setGrantExpiries((prev) => ({ ...prev, [brand.id]: e.target.value }))
                          }
                          className="h-8 w-36 text-xs"
                          aria-label={`Expiry date for ${brand.name}`}
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleCustomGrant(brand)}
                        >
                          Grant
                        </Button>
                      </div>

                      {brand.unfundedCampaignCredits > 0 || brand.unfundedAccessExpiresAt ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          disabled={isBusy}
                          onClick={() =>
                            void updateBrandAccess(
                              brand.id,
                              { revoke: true },
                              `Revoked Partner Pass access for ${brand.name}.`,
                            )
                          }
                        >
                          <ShieldOff className="mr-1 size-3.5" />
                          Revoke
                        </Button>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </TabsContent>

      <TabsContent value="codes" className="space-y-6">
        <Card className="border-surface-border bg-surface">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="size-4 text-brand" />
              Generate Partner Pass Code
            </CardTitle>
            <CardDescription>
              Create an invite code and magic link (/brand/account?pass=CODE) for brands to unlock
              Community (Unfunded) campaigns.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateCode} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="space-y-1.5">
                <label htmlFor="pass-code" className="text-xs font-medium text-copy-secondary">
                  Code (optional)
                </label>
                <Input
                  id="pass-code"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  placeholder="Auto-generated"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="pass-credits" className="text-xs font-medium text-copy-secondary">
                  Credits Granted
                </label>
                <Input
                  id="pass-credits"
                  type="number"
                  min={1}
                  max={100}
                  value={newCreditsGranted}
                  onChange={(e) => setNewCreditsGranted(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="pass-max" className="text-xs font-medium text-copy-secondary">
                  Max Redemptions
                </label>
                <Input
                  id="pass-max"
                  type="number"
                  min={1}
                  max={1000}
                  value={newMaxRedemptions}
                  onChange={(e) => setNewMaxRedemptions(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="pass-expiry" className="text-xs font-medium text-copy-secondary">
                  Expires At (optional)
                </label>
                <Input
                  id="pass-expiry"
                  type="date"
                  value={newExpiresAt}
                  onChange={(e) => setNewExpiresAt(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="pass-brand" className="text-xs font-medium text-copy-secondary">
                  Restrict to Brand (optional)
                </label>
                <Select
                  value={newBrandId || "__any__"}
                  onValueChange={(value) => setNewBrandId(value === "__any__" ? "" : value)}
                >
                  <SelectTrigger id="pass-brand" className="h-9 rounded-md">
                    <SelectValue placeholder="Any brand" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__any__">Any brand</SelectItem>
                    {brands.map((brand) => (
                      <SelectItem key={brand.id} value={brand.id}>
                        {brand.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="sm:col-span-2 lg:col-span-5 flex justify-end">
                <Button type="submit" disabled={isCreatingCode}>
                  {isCreatingCode ? "Generating…" : "Generate Partner Pass Code"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {codes.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-copy-muted">
              No Partner Pass codes created yet.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {codes.map((code) => {
              const status = getCodeStatus(code);
              const magicLink = buildMagicLink(code.code);
              const isCodeCopied = copiedKey === `code:${code.id}`;
              const isLinkCopied = copiedKey === `link:${code.id}`;

              return (
                <Card key={code.id} className="border-surface-border bg-surface">
                  <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="rounded bg-subtle px-2 py-0.5 font-mono text-sm font-semibold text-copy-primary">
                          {code.code}
                        </code>
                        <Badge variant={status.variant}>{status.label}</Badge>
                        {code.brand ? (
                          <Badge variant="outline">Brand: {code.brand.name}</Badge>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-copy-secondary">
                        <span>+{code.creditsGranted} credits</span>
                        <span>
                          Used {code.usedCount} / {code.maxRedemptions}
                        </span>
                        <span>Expires: {formatDate(code.expiresAt)}</span>
                        <span>Created: {formatDate(code.createdAt)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void copyToClipboard(code.code, `code:${code.id}`, "Code")}
                      >
                        {isCodeCopied ? (
                          <Check className="mr-1 size-3.5" />
                        ) : (
                          <Copy className="mr-1 size-3.5" />
                        )}
                        Copy Code
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void copyToClipboard(magicLink, `link:${code.id}`, "Magic link")
                        }
                      >
                        {isLinkCopied ? (
                          <Check className="mr-1 size-3.5" />
                        ) : (
                          <Link2 className="mr-1 size-3.5" />
                        )}
                        Copy Magic Link
                      </Button>
                      {!code.isRevoked ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          disabled={revokingCodeId === code.id}
                          onClick={() => void handleRevokeCode(code)}
                        >
                          <ShieldOff className="mr-1 size-3.5" />
                          Revoke
                        </Button>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </TabsContent>
    </Tabs>
  );
}
