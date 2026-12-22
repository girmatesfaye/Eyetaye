import { z } from "zod";
import { CONTENT_LANGUAGES, CREATOR_CATEGORIES } from "./options";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/, "Username must be 3–20 characters (letters, numbers, underscores).");

export const profileUpdateSchema = z.object({
  name: z.string().trim().max(80).nullable().optional(),
  username: usernameSchema.nullable().optional(),
  languages: z.array(z.enum(CONTENT_LANGUAGES)).max(CONTENT_LANGUAGES.length).optional(),
  categories: z.array(z.enum(CREATOR_CATEGORIES)).max(CREATOR_CATEGORIES.length).optional(),
  alertsEnabled: z.boolean().optional(),
  campaignAlertsEnabled: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "Choose at least one profile setting to update.",
});

export function normalizeEthiopianPhone(value: string | null | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (!/^(?:\+251|0)(?:9|7)\d{8}$/.test(value)) return undefined;
  return value.startsWith("0") ? `+251${value.slice(1)}` : value;
}