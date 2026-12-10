import { NextResponse } from "next/server";
import {
  brandCreatorsQuerySchema,
  type BrandCreatorsQuery,
  type BrandCreatorsResponse,
} from "@/lib/brand/creators-math";

export interface BrandCreatorsRouteDeps {
  requireBrandApi: () => Promise<
    | { session: { userId: string }; response: null }
    | { session: null; response: NextResponse }
  >;
  listBrandCreators: (
    userId: string,
    filters: Partial<BrandCreatorsQuery>,
  ) => Promise<BrandCreatorsResponse>;
  errorResponse: (error: unknown) => NextResponse;
}

export async function handleBrandCreatorsGet(
  request: Request,
  deps: BrandCreatorsRouteDeps,
): Promise<NextResponse> {
  const auth = await deps.requireBrandApi();
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const parsed = brandCreatorsQuerySchema.safeParse({
    campaignId: searchParams.get("campaignId") ?? undefined,
    platform: searchParams.get("platform") ?? undefined,
    sort: searchParams.get("sort") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    pageSize: searchParams.get("pageSize") ?? undefined,
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    return NextResponse.json(
      { error: firstIssue || "Invalid query parameters." },
      { status: 400 },
    );
  }

  try {
    const data = await deps.listBrandCreators(auth.session.userId, parsed.data);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return deps.errorResponse(error);
  }
}

