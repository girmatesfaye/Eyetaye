"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  Check,
  Copy,
  KeyRound,
  Link2,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  ShieldOff,
  TicketCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

type BrandFilter = "ALL" | "ACTIVE" | "INACTIVE" | "AGENCY";
type CodeFilter = "ALL" | "Active" | "Exhausted" | "Expired" | "Revoked";

type PendingRevoke =
  | { kind: "brand"; brand: AdminBrandPartnerPassRow }
  | { kind: "code"; code: AdminUnfundedCodeRow };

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
  label: Exclude<CodeFilter, "ALL">;
  variant: "default" | "secondary" | "destructive" | "outline";
} {
  if (code.isRevoked) return { label: "Revoked", variant: "destructive" };
  if (code.usedCount >= code.maxRedemptions) return { label: "Exhausted", variant: "secondary" };
  if (code.expiresAt && new Date(code.expiresAt) <= new Date()) {
    return { label: "Expired", variant: "outline" };
  }
  return { label: "Active", variant: "default" };
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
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
  const [brandFilter, setBrandFilter] = useState<BrandFilter>("ALL");
  const [codeFilter, setCodeFilter] = useState<CodeFilter>("ALL");
  const [updatingBrandId, setUpdatingBrandId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const isFirstMount = useRef(true);

  // Manage Brand dialog state
  const [managedBrandId, setManagedBrandId] = useState<string | null>(null);
  const [grantAmount, setGrantAmount] = useState("1");
  const [grantExpiry, setGrantExpiry] = useState("");

  // New Code dialog state
  const [isNewCodeOpen, setIsNewCodeOpen] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newCreditsGranted, setNewCreditsGranted] = useState("1");
  const [newMaxRedemptions, setNewMaxRedemptions] = useState("1");
  const [newExpiresAt, setNewExpiresAt] = useState("");
  const [newBrandId, setNewBrandId] = useState("");
  const [isCreatingCode, setIsCreatingCode] = useState(false);

  // Revoke confirmation dialog state
  const [pendingRevoke, setPendingRevoke] = useState<PendingRevoke | null>(null);
  const [isRevoking, setIsRevoking] = useState(false);

  const managedBrand = useMemo(
    () => brands.find((b) => b.id === managedBrandId) ?? null,
    [brands, managedBrandId],
  );

  const stats = useMemo(() => {
    const activePasses = brands.filter((b) => b.hasActiveAccess).length;
    const activeCodes = codes.filter((c) => getCodeStatus(c).label === "Active").length;
    const totalRedemptions = codes.reduce((sum, c) => sum + c.usedCount, 0);
    return {
      totalBrands: brands.length,
      activePasses,
      activeCodes,
      totalRedemptions,
    };
  }, [brands, codes]);

  const filteredBrands = useMemo(() => {
    return brands.filter((brand) => {
      if (brandFilter === "ACTIVE") return brand.hasActiveAccess;
      if (brandFilter === "INACTIVE") return !brand.hasActiveAccess;
      if (brandFilter === "AGENCY") return brand.isAgency;
      return true;
    });
  }, [brands, brandFilter]);

  const filteredCodes = useMemo(() => {
    return codes.filter((code) => {
      if (codeFilter === "ALL") return true;
      return getCodeStatus(code).label === codeFilter;
    });
  }, [codes, codeFilter]);

  const brandFilterCounts = useMemo(
    () => ({
      ALL: brands.length,
      ACTIVE: brands.filter((b) => b.hasActiveAccess).length,
      INACTIVE: brands.filter((b) => !b.hasActiveAccess).length,
      AGENCY: brands.filter((b) => b.isAgency).length,
    }),
    [brands],
  );

  const codeFilterCounts = useMemo(() => {
    const counts: Record<CodeFilter, number> = {
      ALL: codes.length,
      Active: 0,
      Exhausted: 0,
      Expired: 0,
      Revoked: 0,
    };
    for (const code of codes) {
      counts[getCodeStatus(code).label] += 1;
    }
    return counts;
  }, [codes]);

  const fetchBrands = useCallback(async (query: string) => {
    setIsSearching(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      const res = await fetch(
        `/api/admin/brands${params.toString() ? `?${params.toString()}` : ""}`,
        { cache: "no-store" },
      );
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
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void fetchBrands(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, fetchBrands]);

  function openManageBrand(brand: AdminBrandPartnerPassRow) {
    setManagedBrandId(brand.id);
    setGrantAmount("1");
    setGrantExpiry(toDateInputValue(brand.unfundedAccessExpiresAt));
  }

  async function updateBrandAccess(
    brandId: string,
    body: { creditsDelta?: number; credits?: number; expiresAt?: string | null; revoke?: boolean },
    successMessage: string,
  ): Promise<boolean> {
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
        return false;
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
      return true;
    } catch {
      toast.error("Network error while updating brand access.");
      return false;
    } finally {
      setUpdatingBrandId(null);
    }
  }

  async function handleCustomGrant(event: React.FormEvent) {
    event.preventDefault();
    if (!managedBrand) return;

    const delta = Number.parseInt(grantAmount, 10);
    if (!Number.isFinite(delta) || delta < 1) {
      toast.error("Enter a positive number of credits to grant.");
      return;
    }

    const expiryDateStr = grantExpiry.trim();
    const expiresAt = expiryDateStr
      ? new Date(`${expiryDateStr}T23:59:59.999Z`).toISOString()
      : null;

    const ok = await updateBrandAccess(
      managedBrand.id,
      {
        creditsDelta: delta,
        ...(expiryDateStr ? { expiresAt } : {}),
      },
      `Granted +${delta} Partner Pass credit${delta === 1 ? "" : "s"} to ${managedBrand.name}.`,
    );
    if (ok) {
      setManagedBrandId(null);
    }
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
          expiresAt: newExpiresAt
            ? new Date(`${newExpiresAt}T23:59:59.999Z`).toISOString()
            : null,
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
      setIsNewCodeOpen(false);
      toast.success(`Created Partner Pass code ${payload.code.code}.`);
    } catch {
      toast.error("Network error while creating Partner Pass code.");
    } finally {
      setIsCreatingCode(false);
    }
  }

  async function handleConfirmRevoke() {
    if (!pendingRevoke) return;
    setIsRevoking(true);
    try {
      if (pendingRevoke.kind === "brand") {
        const { brand } = pendingRevoke;
        const ok = await updateBrandAccess(
          brand.id,
          { revoke: true },
          `Revoked Partner Pass access for ${brand.name}.`,
        );
        if (ok) {
          setPendingRevoke(null);
          if (managedBrandId === brand.id) setManagedBrandId(null);
        }
      } else {
        const { code } = pendingRevoke;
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
        setPendingRevoke(null);
        toast.success(`Revoked ${code.code}.`);
      }
    } catch {
      toast.error("Network error while revoking access.");
    } finally {
      setIsRevoking(false);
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

  const brandFilters: { value: BrandFilter; label: string }[] = [
    { value: "ALL", label: "All" },
    { value: "ACTIVE", label: "Active Pass" },
    { value: "INACTIVE", label: "No Pass" },
    { value: "AGENCY", label: "Agency" },
  ];

  const codeFilters: { value: CodeFilter; label: string }[] = [
    { value: "ALL", label: "All" },
    { value: "Active", label: "Active" },
    { value: "Exhausted", label: "Exhausted" },
    { value: "Expired", label: "Expired" },
    { value: "Revoked", label: "Revoked" },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-copy-primary">
            Brands & Partner Pass
          </h1>
          <p className="mt-1 text-sm text-copy-secondary">
            Manage brand credits, expiry dates, and invite codes for Community campaigns.
          </p>
        </div>
        <Button type="button" onClick={() => setIsNewCodeOpen(true)} className="shrink-0">
          <Plus className="size-4" />
          New Code
        </Button>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="border-surface-border bg-surface py-0">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-copy-secondary">Total Brands</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-copy-primary">
                {stats.totalBrands}
              </p>
            </div>
            <Building2 className="size-5 text-copy-muted" />
          </CardContent>
        </Card>

        <Card className="border-surface-border bg-surface py-0">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-copy-secondary">Active Partner Passes</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-copy-primary">
                {stats.activePasses}
              </p>
            </div>
            <ShieldCheck className="size-5 text-brand" />
          </CardContent>
        </Card>

        <Card className="border-surface-border bg-surface py-0">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-copy-secondary">Active Codes</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-copy-primary">
                {stats.activeCodes}
              </p>
            </div>
            <KeyRound className="size-5 text-copy-muted" />
          </CardContent>
        </Card>

        <Card className="border-surface-border bg-surface py-0">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-copy-secondary">Total Redemptions</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-copy-primary">
                {stats.totalRedemptions}
              </p>
            </div>
            <TicketCheck className="size-5 text-copy-muted" />
          </CardContent>
        </Card>
      </div>

      {/* Main Tabs */}
      <Tabs defaultValue="brands" className="space-y-4">
        <TabsList>
          <TabsTrigger value="brands">Brands & Credits ({brands.length})</TabsTrigger>
          <TabsTrigger value="codes">Partner Pass Codes ({codes.length})</TabsTrigger>
        </TabsList>

        {/* Brands Table Tab */}
        <TabsContent value="brands" className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {brandFilters.map((filter) => {
                const isActive = brandFilter === filter.value;
                return (
                  <Button
                    key={filter.value}
                    type="button"
                    size="sm"
                    variant={isActive ? "default" : "outline"}
                    onClick={() => setBrandFilter(filter.value)}
                  >
                    {filter.label}
                    <span className="ml-1 text-xs opacity-75 tabular-nums">
                      {brandFilterCounts[filter.value]}
                    </span>
                  </Button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {isSearching ? <span className="text-xs text-copy-muted">Searching…</span> : null}
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-copy-muted" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search brands…"
                  className="pl-9"
                  aria-label="Search brands"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-surface-border bg-surface">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-surface-border bg-subtle/60 text-xs font-medium text-copy-secondary">
                <tr>
                  <th className="px-4 py-3">Brand</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Credits</th>
                  <th className="px-4 py-3">Expiry</th>
                  <th className="px-4 py-3">Community Campaigns</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {filteredBrands.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-copy-muted">
                      No brands matched your current search or filter.
                    </td>
                  </tr>
                ) : (
                  filteredBrands.map((brand) => {
                    const isBusy = updatingBrandId === brand.id;
                    return (
                      <tr key={brand.id} className="transition-colors hover:bg-subtle/40">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-copy-primary">{brand.name}</span>
                            {brand.isAgency ? <Badge variant="secondary">Agency</Badge> : null}
                          </div>
                          {brand.industry || brand.website ? (
                            <p className="mt-0.5 max-w-[260px] truncate text-xs text-copy-muted">
                              {[brand.industry, brand.website].filter(Boolean).join(" · ")}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={brand.hasActiveAccess ? "default" : "outline"}>
                            {brand.hasActiveAccess ? "Active Pass" : "No Pass"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 font-medium tabular-nums text-copy-primary">
                          {brand.unfundedCampaignCredits}
                        </td>
                        <td className="px-4 py-3 text-xs text-copy-secondary">
                          {formatDate(brand.unfundedAccessExpiresAt)}
                        </td>
                        <td className="px-4 py-3 text-xs text-copy-secondary tabular-nums">
                          {brand.activeUnfundedCampaignsCount} active /{" "}
                          {brand.totalUnfundedCampaignsCount} total
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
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
                              <Plus className="size-3.5" />1
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => openManageBrand(brand)}
                            >
                              <Settings2 className="size-3.5" />
                              Manage
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* Partner Pass Codes Table Tab */}
        <TabsContent value="codes" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {codeFilters.map((filter) => {
                const isActive = codeFilter === filter.value;
                return (
                  <Button
                    key={filter.value}
                    type="button"
                    size="sm"
                    variant={isActive ? "default" : "outline"}
                    onClick={() => setCodeFilter(filter.value)}
                  >
                    {filter.label}
                    <span className="ml-1 text-xs opacity-75 tabular-nums">
                      {codeFilterCounts[filter.value]}
                    </span>
                  </Button>
                );
              })}
            </div>

            <Button type="button" size="sm" variant="outline" onClick={() => setIsNewCodeOpen(true)}>
              <Plus className="size-3.5" />
              New Code
            </Button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-surface-border bg-surface">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-surface-border bg-subtle/60 text-xs font-medium text-copy-secondary">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Credits</th>
                  <th className="px-4 py-3">Usage</th>
                  <th className="px-4 py-3">Restriction</th>
                  <th className="px-4 py-3">Expires</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {filteredCodes.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-copy-muted">
                      {codes.length === 0
                        ? "No Partner Pass codes created yet."
                        : "No codes matched the selected status."}
                    </td>
                  </tr>
                ) : (
                  filteredCodes.map((code) => {
                    const status = getCodeStatus(code);
                    const magicLink = buildMagicLink(code.code);
                    const isCodeCopied = copiedKey === `code:${code.id}`;
                    const isLinkCopied = copiedKey === `link:${code.id}`;

                    return (
                      <tr key={code.id} className="transition-colors hover:bg-subtle/40">
                        <td className="px-4 py-3">
                          <code className="rounded bg-subtle px-2 py-0.5 font-mono text-xs font-semibold text-copy-primary">
                            {code.code}
                          </code>
                          <p className="mt-1 text-xs text-copy-muted">
                            Created {formatDate(code.createdAt)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={status.variant}>{status.label}</Badge>
                        </td>
                        <td className="px-4 py-3 font-medium tabular-nums text-copy-primary">
                          +{code.creditsGranted}
                        </td>
                        <td className="px-4 py-3 text-xs text-copy-secondary tabular-nums">
                          {code.usedCount} / {code.maxRedemptions}
                        </td>
                        <td className="px-4 py-3 text-xs text-copy-secondary">
                          {code.brand ? code.brand.name : "Any brand"}
                        </td>
                        <td className="px-4 py-3 text-xs text-copy-secondary">
                          {formatDate(code.expiresAt)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                void copyToClipboard(code.code, `code:${code.id}`, "Code")
                              }
                            >
                              {isCodeCopied ? (
                                <Check className="size-3.5" />
                              ) : (
                                <Copy className="size-3.5" />
                              )}
                              Code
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
                                <Check className="size-3.5" />
                              ) : (
                                <Link2 className="size-3.5" />
                              )}
                              Link
                            </Button>
                            {!code.isRevoked ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                onClick={() => setPendingRevoke({ kind: "code", code })}
                              >
                                <ShieldOff className="size-3.5" />
                                Revoke
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Manage Brand Dialog */}
      <Dialog
        open={Boolean(managedBrand)}
        onOpenChange={(open) => {
          if (!open) setManagedBrandId(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          {managedBrand ? (
            <>
              <DialogHeader>
                <DialogTitle>{managedBrand.name}</DialogTitle>
                <DialogDescription>
                  Manage Partner Pass credits and expiry for Community campaigns.
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-3 gap-2 rounded-lg border border-surface-border bg-subtle/40 p-3 text-center">
                <div>
                  <p className="text-[11px] text-copy-muted">Credits</p>
                  <p className="text-base font-semibold tabular-nums text-copy-primary">
                    {managedBrand.unfundedCampaignCredits}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-copy-muted">Expiry</p>
                  <p className="text-xs font-medium text-copy-primary">
                    {formatDate(managedBrand.unfundedAccessExpiresAt)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-copy-muted">Campaigns</p>
                  <p className="text-xs font-medium tabular-nums text-copy-primary">
                    {managedBrand.activeUnfundedCampaignsCount} /{" "}
                    {managedBrand.totalUnfundedCampaignsCount}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-copy-secondary">Quick Grant</p>
                <div className="flex items-center gap-2">
                  {[1, 3, 5].map((amount) => (
                    <Button
                      key={amount}
                      type="button"
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      disabled={updatingBrandId === managedBrand.id}
                      onClick={() =>
                        void updateBrandAccess(
                          managedBrand.id,
                          { creditsDelta: amount },
                          `Granted +${amount} credit${amount === 1 ? "" : "s"} to ${managedBrand.name}.`,
                        )
                      }
                    >
                      +{amount} Credit{amount === 1 ? "" : "s"}
                    </Button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleCustomGrant} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="manage-grant-amount"
                      className="text-xs font-medium text-copy-secondary"
                    >
                      Credits to Add
                    </label>
                    <Input
                      id="manage-grant-amount"
                      type="number"
                      min={1}
                      max={100}
                      value={grantAmount}
                      onChange={(e) => setGrantAmount(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="manage-grant-expiry"
                      className="text-xs font-medium text-copy-secondary"
                    >
                      Expiry Date (optional)
                    </label>
                    <Input
                      id="manage-grant-expiry"
                      type="date"
                      value={grantExpiry}
                      onChange={(e) => setGrantExpiry(e.target.value)}
                    />
                  </div>
                </div>

                <DialogFooter className="items-center sm:justify-between">
                  {managedBrand.unfundedCampaignCredits > 0 ||
                  managedBrand.unfundedAccessExpiresAt ? (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={updatingBrandId === managedBrand.id}
                      onClick={() => setPendingRevoke({ kind: "brand", brand: managedBrand })}
                    >
                      <ShieldOff className="size-3.5" />
                      Revoke Access
                    </Button>
                  ) : (
                    <span />
                  )}

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setManagedBrandId(null)}
                    >
                      Close
                    </Button>
                    <Button type="submit" disabled={updatingBrandId === managedBrand.id}>
                      Grant Credits
                    </Button>
                  </div>
                </DialogFooter>
              </form>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* New Partner Pass Code Dialog */}
      <Dialog open={isNewCodeOpen} onOpenChange={setIsNewCodeOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Generate Partner Pass Code</DialogTitle>
            <DialogDescription>
              Create an invite code and magic link (<code>/brand/account?pass=CODE</code>) to unlock
              Community campaigns.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateCode} className="space-y-3">
            <div className="space-y-1.5">
              <label htmlFor="pass-code" className="text-xs font-medium text-copy-secondary">
                Code (optional)
              </label>
              <Input
                id="pass-code"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                placeholder="Auto-generated if left blank"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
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
            </div>

            <div className="grid grid-cols-2 gap-3">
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
                  Restrict to Brand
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
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsNewCodeOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isCreatingCode}>
                {isCreatingCode ? "Generating…" : "Generate Code"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Revoke Confirmation Dialog */}
      <Dialog
        open={Boolean(pendingRevoke)}
        onOpenChange={(open) => {
          if (!open && !isRevoking) setPendingRevoke(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {pendingRevoke?.kind === "brand"
                ? "Revoke Partner Pass access?"
                : "Revoke Partner Pass code?"}
            </DialogTitle>
            <DialogDescription>
              {pendingRevoke?.kind === "brand"
                ? `This will clear all remaining Partner Pass credits and expiry for ${pendingRevoke.brand.name}.`
                : pendingRevoke?.kind === "code"
                  ? `Code ${pendingRevoke.code.code} will immediately stop working for any future redemptions.`
                  : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isRevoking}
              onClick={() => setPendingRevoke(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isRevoking}
              onClick={() => void handleConfirmRevoke()}
            >
              {isRevoking ? "Revoking…" : "Confirm Revoke"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
