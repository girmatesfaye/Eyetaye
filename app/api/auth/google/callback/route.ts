// Handle Google OAuth callback, verify user email, and issue session cookie.
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sessionCookieOptions, signSession } from "@/lib/auth/session";
import { getBrandSetupDestination } from "@/lib/auth/brand-setup";
import { REFERRAL_COOKIE_NAME, resolveReferrerUserId } from "@/lib/referrals";

function clearStateCookie(response: NextResponse) {
  response.cookies.set("google_auth_state", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: Request) {
  const origin = process.env.APP_URL ?? new URL(request.url).origin;
  const redirectWithError = (message: string) =>
    clearStateCookie(NextResponse.redirect(`${origin}/sign-in?error=${encodeURIComponent(message)}`));

  const url = new URL(request.url);
  const cookieStore = await cookies();
  const storedState = cookieStore.get("google_auth_state")?.value;
  const returnedState = url.searchParams.get("state");

  if (!storedState || !returnedState || storedState !== returnedState) {
    return redirectWithError("Google sign-in state validation failed.");
  }

  const code = url.searchParams.get("code");
  if (!code) {
    return redirectWithError(
      url.searchParams.get("error_description") ?? url.searchParams.get("error") ?? "Google sign-in was cancelled.",
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return redirectWithError("Google sign-in is not configured.");
  }

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: `${origin}/api/auth/google/callback`,
      }),
      cache: "no-store",
    });

    const token = (await tokenResponse.json()) as { access_token?: string; error_description?: string };
    if (!tokenResponse.ok || !token.access_token) {
      return redirectWithError(token.error_description ?? "Google token exchange failed.");
    }

    const userInfoResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${token.access_token}` },
      cache: "no-store",
    });

    const profile = (await userInfoResponse.json()) as { email?: string; email_verified?: boolean };
    if (!userInfoResponse.ok || !profile.email || !profile.email_verified) {
      return redirectWithError("A verified Google email address is required.");
    }

    const email = profile.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });

    if (existing?.isBanned) {
      return redirectWithError("Your account has been suspended.");
    }

    const cookieStore = await cookies();
    const referredByUserId = existing
      ? null
      : await resolveReferrerUserId(cookieStore.get(REFERRAL_COOKIE_NAME)?.value);

    const user = existing
      ? existing.emailVerifiedAt
        ? existing
        : await prisma.user.update({ where: { id: existing.id }, data: { emailVerifiedAt: new Date() } })
      : await prisma.user.create({
          data: {
            email,
            emailVerifiedAt: new Date(),
            role: "CREATOR",
            ...(referredByUserId ? { referredByUserId } : {}),
          },
        });

    const isAdmin = user.role === "ADMIN";
    const twoFactorRequired = isAdmin && process.env.NODE_ENV === "production";
    const twoFactorVerified = isAdmin && !twoFactorRequired;
    const sessionToken = await signSession({ userId: user.id, role: user.role, twoFactorVerified });

    const brandSetupDestination = getBrandSetupDestination(user);
    const destination = twoFactorRequired
      ? "/admin/2fa"
      : user.role === "ADMIN"
        ? "/admin"
        : brandSetupDestination
          ? brandSetupDestination
        : !user.onboardingCompletedAt
          ? "/onboarding"
          : "/discover";

    const response = clearStateCookie(NextResponse.redirect(`${origin}${destination}`));
    response.cookies.set({ ...sessionCookieOptions(), value: sessionToken });
    return response;
  } catch (error) {
    console.error("Google auth callback error:", error);
    return redirectWithError("Unable to sign in with Google right now.");
  }
}

