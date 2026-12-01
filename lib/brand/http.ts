import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/server";
import { BrandOperationError } from "@/lib/brand/campaigns";

export async function requireBrandApi() {
  const session = await getSession();
  if (!session) {
    return {
      session: null,
      response: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
  if (session.role !== "BRAND") {
    return {
      session: null,
      response: NextResponse.json({ error: "Brand access required." }, { status: 403 }),
    };
  }
  return { session, response: null };
}

export function brandErrorResponse(error: unknown) {
  if (error instanceof BrandOperationError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  return NextResponse.json({ error: "Brand campaign operation failed." }, { status: 500 });
}

export async function parseBrandJsonRequest<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<{ success: true; data: z.infer<T> } | { success: false; response: NextResponse }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return {
      success: false,
      response: NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }),
    };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    return {
      success: false,
      response: NextResponse.json(
        { error: firstIssue || "Invalid request details." },
        { status: 400 },
      ),
    };
  }
  return { success: true, data: parsed.data };
}

