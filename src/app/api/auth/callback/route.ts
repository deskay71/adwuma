import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") || "/dashboard";
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(safeRedirect(origin, next));
  }

  if (tokenHash) {
    const { error } = await supabase.auth.verifyOtp({
      type: (type as any) ?? "magiclink",
      token_hash: tokenHash,
    });
    if (!error) return NextResponse.redirect(safeRedirect(origin, next));
  }

  // Older magic-link format: ?token=...&type=magiclink
  const legacyToken = searchParams.get("token");
  if (legacyToken) {
    const { error } = await supabase.auth.verifyOtp({
      type: (type as any) ?? "magiclink",
      token: legacyToken,
    });
    if (!error) return NextResponse.redirect(safeRedirect(origin, next));
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}

function safeRedirect(origin: string, next: string): string {
  if (!next.startsWith("/") || next.startsWith("//")) return `${origin}/dashboard`;
  return `${origin}${next}`;
}
