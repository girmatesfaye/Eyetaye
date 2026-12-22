import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/server";

const platformSchema = z.enum(["tiktok", "instagram", "youtube"]);

export async function GET(request: Request, context: { params: Promise<{ platform: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.role !== "CREATOR") return NextResponse.json({ error: "Creator access required." }, { status: 403 });

  const parsed = platformSchema.safeParse((await context.params).platform);
  if (!parsed.success) return NextResponse.json({ error: "Unsupported social platform." }, { status: 400 });

  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const origin = process.env.APP_URL ?? new URL(request.url).origin;
  const callback = `${origin}/api/oauth/${parsed.data}/callback`;
  let authorizationUrl: URL;

  if (parsed.data === "tiktok") {
    authorizationUrl = new URL("https://www.tiktok.com/v2/auth/authorize/");
    authorizationUrl.searchParams.set("client_key", process.env.TIKTOK_CLIENT_KEY ?? "");
    authorizationUrl.searchParams.set("scope", "user.info.basic,video.list");
  } else if (parsed.data === "instagram") {
    authorizationUrl = new URL("https://www.facebook.com/v23.0/dialog/oauth");
    authorizationUrl.searchParams.set("client_id", process.env.META_APP_ID ?? "");
    if (process.env.META_CONFIG_ID) {
      authorizationUrl.searchParams.set("config_id", process.env.META_CONFIG_ID);
    } else {
      authorizationUrl.searchParams.set("scope", "instagram_basic,instagram_manage_insights,pages_read_engagement,pages_show_list");
    }
  } else {
    authorizationUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authorizationUrl.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID ?? "");
    authorizationUrl.searchParams.set("scope", "openid https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly");
    authorizationUrl.searchParams.set("access_type", "offline");
    authorizationUrl.searchParams.set("prompt", "consent");
  }

  const configured = parsed.data === "tiktok"
    ? Boolean(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET)
    : parsed.data === "instagram"
      ? Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET)
      : Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  if (!configured) return NextResponse.json({ error: "OAuth provider credentials are not configured." }, { status: 503 });

  authorizationUrl.searchParams.set("redirect_uri", callback);
  authorizationUrl.searchParams.set("state", state);
  authorizationUrl.searchParams.set("response_type", "code");
  if (parsed.data === "tiktok") {
    authorizationUrl.searchParams.set("code_challenge", challenge);
    authorizationUrl.searchParams.set("code_challenge_method", "S256");
  }

  const response = NextResponse.redirect(authorizationUrl);
  response.cookies.set(`oauth_state_${parsed.data}`, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  if (parsed.data === "tiktok") {
    response.cookies.set(`oauth_verifier_${parsed.data}`, verifier, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
  }
  return response;
}
