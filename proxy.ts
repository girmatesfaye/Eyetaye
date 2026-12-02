import { NextResponse, type NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/session";

const creatorRoutes = ["/clips", "/wallet", "/profile", "/appeals", "/support"];

function startsWithAny(pathname: string, routes: string[]): boolean {
  return routes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("klipet_session")?.value;
  const session = await verifySession(token);

  const isCreatorPrivate = startsWithAny(pathname, creatorRoutes);
  const isBrandPrivate = pathname === "/brand" || pathname.startsWith("/brand/");
  const isAdminPrivate = pathname === "/admin" || pathname.startsWith("/admin/");

  if (pathname === "/" && session) {
    if (session.role === "ADMIN") {
      return NextResponse.redirect(new URL(session.twoFactorVerified ? "/admin" : "/admin/2fa", request.url));
    }
    if (session.role === "BRAND") return NextResponse.redirect(new URL("/brand", request.url));
    return NextResponse.redirect(new URL("/discover", request.url));
  }

  if (!session && (isCreatorPrivate || isBrandPrivate)) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  if (session && (pathname === "/sign-in" || pathname === "/sign-up" || pathname === "/sign-up/brand")) {
    if (session.role === "ADMIN") {
      return NextResponse.redirect(new URL(session.twoFactorVerified ? "/admin" : "/admin/2fa", request.url));
    }
    if (session.role === "BRAND") return NextResponse.redirect(new URL("/brand", request.url));
    return NextResponse.redirect(new URL("/discover", request.url));
  }

  if (session && isCreatorPrivate && session.role !== "CREATOR") {
    return NextResponse.redirect(new URL(session.role === "ADMIN" ? "/admin" : "/brand", request.url));
  }

  if (session && isBrandPrivate && session.role !== "BRAND") {
    return NextResponse.redirect(new URL(session.role === "ADMIN" ? "/admin" : "/discover", request.url));
  }

  if (isAdminPrivate) {
    if (!session || session.role !== "ADMIN") {
      return NextResponse.redirect(new URL("/sign-in", request.url));
    }
    if (pathname !== "/admin/2fa" && !session.twoFactorVerified) {
      return NextResponse.redirect(new URL("/admin/2fa", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/clips/:path*", "/wallet/:path*", "/profile/:path*", "/appeals/:path*", "/support/:path*", "/brand/:path*", "/admin/:path*", "/sign-in", "/sign-up", "/sign-up/brand"],
};
