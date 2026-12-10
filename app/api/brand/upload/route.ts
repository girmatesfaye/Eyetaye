import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { requireBrandApi } from "@/lib/brand/http";

const MAX_COVER_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_ASSET_BYTES = 50 * 1024 * 1024; // 50 MB

const ALLOWED_COVER_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
// Allowed MIME types for uploaded manual transfer receipt images and PDFs.
const ALLOWED_RECEIPT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

function sanitizeFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "file";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/-+/g, "-");
  return cleaned.slice(0, 100) || "file";
}

export async function POST(request: Request) {
  const auth = await requireBrandApi();
  if (auth.response) {
    return auth.response;
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      {
        error:
          "File upload is not configured yet. Set BLOB_READ_WRITE_TOKEN in your environment or paste a URL instead.",
      },
      { status: 503 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data." }, { status: 400 });
  }

  const file = formData.get("file");
  const kindRaw = formData.get("kind");
  // Support cover images, campaign asset packs, and manual transfer receipt uploads.
  const kind = kindRaw === "cover" ? "cover" : kindRaw === "receipt" ? "receipt" : "assets";

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "A non-empty file is required." }, { status: 400 });
  }

  if (kind === "cover") {
    if (!ALLOWED_COVER_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Cover image must be PNG, JPG, WebP, or GIF." },
        { status: 400 },
      );
    }
    if (file.size > MAX_COVER_BYTES) {
      return NextResponse.json(
        { error: "Cover image must be 5 MB or smaller." },
        { status: 400 },
      );
    }
  } else if (kind === "receipt") {
    // Validate receipt file type and 5 MB size cap for manual transfer proof uploads.
    if (!ALLOWED_RECEIPT_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Receipt must be PNG, JPG, WebP, GIF, or PDF." },
        { status: 400 },
      );
    }
    if (file.size > MAX_COVER_BYTES) {
      return NextResponse.json(
        { error: "Receipt file must be 5 MB or smaller." },
        { status: 400 },
      );
    }
  } else if (file.size > MAX_ASSET_BYTES) {
    return NextResponse.json(
      { error: "Brand asset file must be 50 MB or smaller." },
      { status: 400 },
    );
  }

  const safeName = sanitizeFilename(file.name);
  const pathname = `brands/${auth.session.userId}/${kind}/${Date.now()}-${safeName}`;

  try {
    const blob = await put(pathname, file, {
      access: "public",
      addRandomSuffix: true,
      contentType: file.type || undefined,
    });

    return NextResponse.json(
      {
        url: blob.url,
        pathname: blob.pathname,
        contentType: file.type || "application/octet-stream",
        size: file.size,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Vercel Blob upload failed:", error);
    return NextResponse.json(
      { error: "Upload failed. Please try again or paste a URL." },
      { status: 500 },
    );
  }
}

