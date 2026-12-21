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

  // 1) Authorization-code exchange (the standard Supabase redirect flow).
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
