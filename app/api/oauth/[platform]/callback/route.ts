import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import type { SocialPlatform } from "@prisma/client";
import { getSession } from "@/lib/auth/server";
import { upsertSocialIdentity } from "@/lib/social/oauth";

const platformSchema = z.enum(["tiktok", "instagram", "youtube"]);

export async function GET(request: Request, context: { params: Promise<{ platform: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.role !== "CREATOR") return NextResponse.json({ error: "Creator access required." }, { status: 403 });

  const parsed = platformSchema.safeParse((await context.params).platform);
  if (!parsed.success) return NextResponse.json({ error: "Unsupported social platform." }, { status: 400 });

  const origin = process.env.APP_URL ?? new URL(request.url).origin;
  const profileUrl = (message: string) => NextResponse.redirect(`${origin}/profile?oauth_error=${encodeURIComponent(message)}`);
  const url = new URL(request.url);
  const cookieStore = await cookies();
  const storedState = cookieStore.get(`oauth_state_${parsed.data}`)?.value;
  const returnedState = url.searchParams.get("state");
  if (!storedState || !returnedState || storedState !== returnedState) return profileUrl("OAuth state validation failed.");

  const code = url.searchParams.get("code");
  if (!code) return profileUrl(url.searchParams.get("error_description") ?? url.searchParams.get("error") ?? "OAuth authorization was cancelled.");
  const callback = `${origin}/api/oauth/${parsed.data}/callback`;

  try {
    let identity: { platform: SocialPlatform; platformUserId: string; handle: string; accessToken: string; refreshToken?: string; expiresAt?: Date };

    if (parsed.data === "tiktok") {
      const verifier = (await cookies()).get(`oauth_verifier_${parsed.data}`)?.value;
      if (!verifier) throw new Error("TikTok PKCE verification is missing. Please restart the connection.");
      const tokenResponse = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_key: process.env.TIKTOK_CLIENT_KEY ?? "", client_secret: process.env.TIKTOK_CLIENT_SECRET ?? "", code, grant_type: "authorization_code", redirect_uri: callback, code_verifier: verifier }),
        cache: "no-store",
      });
      const token = await tokenResponse.json() as { access_token?: string; refresh_token?: string; expires_in?: number; open_id?: string; error?: string };
      if (!tokenResponse.ok || !token.access_token) throw new Error(token.error ?? "TikTok token exchange failed.");
      const profileResponse = await fetch("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,username", { headers: { Authorization: `Bearer ${token.access_token}` }, cache: "no-store" });
      const profile = await profileResponse.json() as {
        data?: { user?: { open_id?: string; username?: string; display_name?: string } };
        error?: { code?: string; message?: string };
      };
      const user = profile.data?.user;
      const openId = user?.open_id ?? token.open_id;
      if (!openId) {
        throw new Error(profile.error?.message || profile.error?.code || "Could not read your TikTok profile.");
      }
      identity = { platform: "TIKTOK", platformUserId: openId, handle: user?.username ? `@${user.username}` : user?.display_name ?? "TikTok account", accessToken: token.access_token, refreshToken: token.refresh_token, expiresAt: token.expires_in ? new Date(Date.now() + token.expires_in * 1000) : undefined };
    } else if (parsed.data === "instagram") {
      const tokenResponse = await fetch(
        `https://graph.facebook.com/v23.0/oauth/access_token?client_id=${encodeURIComponent(process.env.META_APP_ID ?? "")}&client_secret=${encodeURIComponent(process.env.META_APP_SECRET ?? "")}&redirect_uri=${encodeURIComponent(callback)}&code=${encodeURIComponent(code)}`,
        { cache: "no-store" },
      );
      const token = await tokenResponse.json() as {
        access_token?: string;
        expires_in?: number;
        error?: { message?: string };
      };
      if (!tokenResponse.ok || !token.access_token) {
        throw new Error(token.error?.message ?? "Instagram token exchange failed.");
      }

      let instagram: { id: string; username?: string } | undefined;

      // 1. Unified Login / direct Instagram Business accounts assigned via business portfolio.
      const businessesResponse = await fetch(
        `https://graph.facebook.com/v23.0/me/businesses?fields=owned_instagram_accounts{id,username},instagram_accounts{id,username}&access_token=${encodeURIComponent(token.access_token)}`,
        { cache: "no-store" },
      );
      if (businessesResponse.ok) {
        const businesses = await businessesResponse.json() as {
          data?: Array<{
            owned_instagram_accounts?: { data?: Array<{ id: string; username?: string }> };
            instagram_accounts?: { data?: Array<{ id: string; username?: string }> };
          }>;
        };
        for (const business of businesses.data ?? []) {
          instagram = business.owned_instagram_accounts?.data?.[0] ?? business.instagram_accounts?.data?.[0];
          if (instagram) break;
        }
      }

      // 2. Fallback: Instagram Professional account linked to a Facebook Page.
      if (!instagram) {
        const pagesResponse = await fetch(
          `https://graph.facebook.com/v23.0/me/accounts?fields=instagram_business_account{id,username}&access_token=${encodeURIComponent(token.access_token)}`,
          { cache: "no-store" },
        );
        if (pagesResponse.ok) {
          const pages = await pagesResponse.json() as {
            data?: Array<{ instagram_business_account?: { id: string; username?: string } }>;
          };
          instagram = pages.data?.find((page) => page.instagram_business_account)?.instagram_business_account;
        }
      }

      // 3. Fallback: Direct Instagram user profile.
      if (!instagram) {
        const meResponse = await fetch(
          `https://graph.instagram.com/v23.0/me?fields=user_id,username&access_token=${encodeURIComponent(token.access_token)}`,
          { cache: "no-store" },
        );
        if (meResponse.ok) {
          const me = await meResponse.json() as { id?: string; user_id?: string; username?: string };
          const id = me.user_id ?? me.id;
          if (id) instagram = { id, username: me.username };
        }
      }

      if (!instagram) throw new Error("An Instagram Professional account is required.");
      identity = {
        platform: "INSTAGRAM",
        platformUserId: instagram.id,
        handle: instagram.username ? `@${instagram.username}` : "Instagram Professional account",
        accessToken: token.access_token,
        expiresAt: token.expires_in ? new Date(Date.now() + token.expires_in * 1000) : undefined,
      };
    } else {
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "", code, grant_type: "authorization_code", redirect_uri: callback }),
        cache: "no-store",
      });
      const token = await tokenResponse.json() as { access_token?: string; refresh_token?: string; expires_in?: number; error_description?: string };
      if (!tokenResponse.ok || !token.access_token) throw new Error(token.error_description ?? "YouTube token exchange failed.");
      const channelResponse = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true&access_token=${encodeURIComponent(token.access_token)}`, { cache: "no-store" });
      const channel = await channelResponse.json() as { items?: Array<{ id: string; snippet?: { title?: string; customUrl?: string } }> };
      const item = channel.items?.[0];
      if (!item) throw new Error("Could not read your YouTube channel.");
      identity = { platform: "YOUTUBE", platformUserId: item.id, handle: item.snippet?.customUrl ?? item.snippet?.title ?? "YouTube channel", accessToken: token.access_token, refreshToken: token.refresh_token, expiresAt: token.expires_in ? new Date(Date.now() + token.expires_in * 1000) : undefined };
    }

    const result = await upsertSocialIdentity(session.userId, identity);
    if (result.conflict) {
      return profileUrl("This social account is already linked to another eyeta user.");
    }

    const response = NextResponse.redirect(`${origin}/profile?oauth=linked&platform=${parsed.data}`);
    response.cookies.set(`oauth_state_${parsed.data}`, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
    if (parsed.data === "tiktok") {
      response.cookies.set("oauth_verifier_tiktok", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
    }
    return response;
  } catch (error) {
    return profileUrl(error instanceof Error ? error.message : "Could not link this social account.");
  }
}
