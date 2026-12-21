import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isEmail } from "@/lib/utils";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { email?: string; next?: string } | null;
  const email = body?.email?.trim().toLowerCase();
  const next = body?.next || "/dashboard";

  if (!email || !isEmail(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const supabase = await createClient();
  const redirectTo = `${req.nextUrl.origin}/api/auth/callback?next=${encodeURIComponent(next)}`;

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: redirectTo, shouldCreateUser: true },
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
