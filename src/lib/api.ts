import { NextResponse } from "next/server";
import { createClient, getSessionUser } from "./supabase/server";

export function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function fail(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export async function requireUser() {
  const user = await getSessionUser();
  if (!user) return { user: null as null, supabase: null as null, error: fail("Not signed in", 401) };
  const supabase = await createClient();
  return { user, supabase, error: null as null };
}

export async function parseJson<T = Record<string, any>>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}
