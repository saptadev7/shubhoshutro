import { NextResponse } from "next/server";
import { createGoogleAuthUrl, isGoogleAuthConfigured } from "@/lib/google-auth";

export async function GET(request: Request) {
  if (!isGoogleAuthConfigured()) {
    return NextResponse.redirect(new URL("/login?error=google_not_configured", request.url));
  }
  const url = new URL(request.url);
  const next = url.searchParams.get("next") || "/home";
  const { url: authUrl } = createGoogleAuthUrl(url.origin, next);
  return NextResponse.redirect(authUrl);
}
