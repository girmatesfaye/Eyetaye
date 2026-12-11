import { z } from "zod";

export const MAX_CAMPAIGN_REFERENCES = 10;
export const MAX_REFERENCE_LABEL_LENGTH = 80;
export const MAX_REFERENCE_URL_LENGTH = 2048;

export interface CampaignReferenceInput {
  label: string;
  url: string;
}

export interface CampaignReferenceItem extends CampaignReferenceInput {
  id: string;
  position: number;
}

export function isValidHttpsUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_REFERENCE_URL_LENGTH) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function safeHttpsUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_REFERENCE_URL_LENGTH) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function httpsUrlSchema(message: string) {
  return z
    .string()
    .trim()
    .min(1, message)
    .max(MAX_REFERENCE_URL_LENGTH, message)
    .refine(isValidHttpsUrl, { message });
}

export const optionalBioLinkUrlSchema = z
  .union([
    httpsUrlSchema("Bio link URL must be a valid HTTPS URL (max 2,048 characters)."),
    z.literal(""),
  ])
  .nullable()
  .optional();

export const campaignReferenceInputSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(1, "Reference label must be between 1 and 80 characters.")
      .max(
        MAX_REFERENCE_LABEL_LENGTH,
        `Reference label must be ${MAX_REFERENCE_LABEL_LENGTH} characters or fewer.`,
      ),
    url: httpsUrlSchema("Reference URL must be a valid HTTPS URL (max 2,048 characters)."),
  })
  .strict();

export const campaignReferencesArraySchema = z
  .array(campaignReferenceInputSchema)
  .max(
    MAX_CAMPAIGN_REFERENCES,
    `You can add up to ${MAX_CAMPAIGN_REFERENCES} reference links per campaign.`,
  );

export type BioLinkResolution =
  | { ok: true; requiresBioLink: boolean; bioLinkUrl: string | null }
  | { ok: false; error: string };

export function resolveBioLinkState(input: {
  requiresBioLink: boolean;
  bioLinkUrl: string | null | undefined;
}): BioLinkResolution {
  if (!input.requiresBioLink) {
    return { ok: true, requiresBioLink: false, bioLinkUrl: null };
  }

  const trimmed = typeof input.bioLinkUrl === "string" ? input.bioLinkUrl.trim() : "";
  if (!trimmed || !isValidHttpsUrl(trimmed)) {
    return {
      ok: false,
      error: "A valid HTTPS URL is required when link in bio is enabled.",
    };
  }

  return {
    ok: true,
    requiresBioLink: true,
    bioLinkUrl: trimmed,
  };
}

export function resolveBioLinkPatch(
  existing: { requiresBioLink: boolean; bioLinkUrl: string | null },
  patch: { requiresBioLink?: boolean; bioLinkUrl?: string | null },
): BioLinkResolution {
  const nextRequiresBioLink = patch.requiresBioLink ?? existing.requiresBioLink;
  const nextBioLinkUrl =
    patch.bioLinkUrl !== undefined
      ? (typeof patch.bioLinkUrl === "string" ? patch.bioLinkUrl.trim() || null : null)
      : existing.bioLinkUrl;

  return resolveBioLinkState({
    requiresBioLink: nextRequiresBioLink,
    bioLinkUrl: nextBioLinkUrl,
  });
}

