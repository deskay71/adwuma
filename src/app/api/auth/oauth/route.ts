import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const PROVIDERS = new Set(["google", "github"]);

/**
 * Starts an OAuth sign-in. Supabase handles the provider's consent screen and
 * sends the browser back to /api/auth/callback with a code.
 *
 * No email is sent, so this path is not affected by the transactional email
 * rate limit that the magic-link flow hits.
 */
export async function GET(req: NextRequest) {
  const { searchParams, origin } = req.nextUrl;
  const provider = (searchParams.get("provider") ?? "google").toLowerCase();
  const next = searchParams.get("next") || "/dashboard";

  if (!PROVIDERS.has(provider)) {
    return NextResponse.redirect(`${origin}/login?error=provider`);
  }
  if (!next.startsWith("/") || next.startsWith("//")) {
    return NextResponse.redirect(`${origin}/login?error=next`);
  }

  const supabase = await createClient();
  const redirectTo = `${origin}/api/auth/callback?next=${encodeURIComponent(next)}`;

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: provider as "google" | "github",
    options: { redirectTo },
  });

  if (error || !data.url) {
    return NextResponse.redirect(`${origin}/login?error=oauth`);
  }

  return NextResponse.redirect(data.url);
}
