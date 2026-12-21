import { json, requireUser } from "@/lib/api";

export async function GET() {
  const { user, supabase, error } = await requireUser();
  if (error) return error;

  const { data, error: dbError } = await supabase!
    .from("applications")
    .select("status, created_at, sent_at, replied_at, interview_at, follow_up_due, job:jobs(title, company)")
    .eq("user_id", user!.id)
    .order("created_at", { ascending: false });

  if (dbError) return json({ error: dbError.message }, { status: 500 });

  const rows = (data ?? []) as any[];
  const now = Date.now();

  const counts = {
    draft: 0,
    sent: 0,
    replied: 0,
    interview: 0,
    offer: 0,
    rejected: 0,
    archived: 0,
  } as Record<string, number>;

  let needsAction = 0;
  const weekAgo = now - 7 * 86_400_000;
  const byDay: Record<string, number> = {};

  for (const row of rows) {
    counts[row.status] = (counts[row.status] ?? 0) + 1;

    if (row.status === "draft") needsAction += 1;
    if (row.status === "sent" && row.follow_up_due && new Date(row.follow_up_due).getTime() <= now) {
      needsAction += 1;
    }
    if (row.status === "interview") needsAction += 1;
    if (row.status === "replied") needsAction += 1;

    const created = new Date(row.created_at).getTime();
    if (created >= weekAgo) {
      const key = new Date(row.created_at).toLocaleDateString(undefined, { weekday: "short" });
      byDay[key] = (byDay[key] ?? 0) + 1;
    }
  }

  const total = rows.length;
  const outbound = total - counts.draft - counts.archived;
  const responses = counts.replied + counts.interview + counts.offer;
  const responseRate = outbound > 0 ? Math.round((responses / outbound) * 100) : 0;

  const dayOrder = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const last7 = dayOrder.map((day) => ({ day, count: byDay[day] ?? 0 }));

  return json({
    stats: {
      total,
      ...counts,
      needsAction,
      responseRate,
      thisWeek: rows.filter((r) => new Date(r.created_at).getTime() >= weekAgo).length,
      byDay: last7,
    },
  });
}
