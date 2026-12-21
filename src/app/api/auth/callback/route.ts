import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") || "/dashboard";
  const type = (searchParams.get("type") || "magiclink") as
    | "magiclink"
    | "email"
    | "recovery"
    | "invite"
    | "signup";

  const supabase = await createClient();
  const redirect = () => NextResponse.redirect(safeRedirect(origin, next));

  // OAuth hand-off from Supabase, which can also arrive as an error.
  const oauthError = searchParams.get("error");
  if (oauthError) {
    const description = searchParams.get("error_description");
    const suffix = description ? `?error=oauth&detail=${encodeURIComponent(description)}` : "?error=oauth";
    return NextResponse.redirect(`${origin}/login${suffix}`);
  }

  // 1) Authorization-code exchange. Used by OAuth providers and by the PKCE
  //    flow Supabase starts for magic links.
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return redirect();
  }

  // 2) Newer magic-link format: ?token_hash=...&type=magiclink
  const tokenHash = searchParams.get("token_hash");
  if (tokenHash) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return redirect();
  }

  // 3) Older magic-link format: ?token=...&type=magiclink
  //    The token itself is the OTP, looked up against the address in the email.
  const legacyToken = searchParams.get("token");
  const email = searchParams.get("email");
  if (legacyToken && email) {
    const { error } = await supabase.auth.verifyOtp({ type, email, token: legacyToken });
    if (!error) return redirect();
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}

function safeRedirect(origin: string, next: string): string {
  if (!next.startsWith("/") || next.startsWith("//")) return `${origin}/dashboard`;
  return `${origin}${next}`;
}
