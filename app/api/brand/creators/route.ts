import { listBrandCreators } from "@/lib/brand/creators";
import { handleBrandCreatorsGet } from "@/lib/brand/creators-http";
import { brandErrorResponse, requireBrandApi } from "@/lib/brand/http";

export async function GET(request: Request) {
  return handleBrandCreatorsGet(request, {
    requireBrandApi,
    listBrandCreators,
    errorResponse: brandErrorResponse,
  });
}
