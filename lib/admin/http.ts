import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/server";
import { CampaignOperationError } from "@/lib/admin/campaigns";

export async function requireAdminApi() {
  const session = await getSession();
  if (!session) {
    return { session: null, response: NextResponse.json({ error: "Authentication required." }, { status: 401 }) };
  }
  if (session.role !== "ADMIN") {
    return { session: null, response: NextResponse.json({ error: "Admin access required." }, { status: 403 }) };
  }
  if (!session.twoFactorVerified) {
    return { session: null, response: NextResponse.json({ error: "Admin two-factor verification required." }, { status: 403 }) };
  }
  return { session, response: null };
}

export function campaignErrorResponse(error: unknown) {
  if (error instanceof CampaignOperationError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  return NextResponse.json({ error: "Campaign operation failed." }, { status: 500 });
}

export async function parseJsonRequest<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<{ success: true; data: z.infer<T> } | { success: false; response: NextResponse }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { success: false, response: NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }) };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return { success: false, response: NextResponse.json({ error: "Invalid request details." }, { status: 400 }) };
  }
  return { success: true, data: parsed.data };
}