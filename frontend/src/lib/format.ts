// Display-only formatting. Times come from the API as UTC ISO strings.

export function naira(amount: number): string {
  return `₦${amount.toLocaleString("en-NG")}`;
}

const dayFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Lagos",
  weekday: "short",
  day: "numeric",
  month: "short",
});
const timeFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: "Africa/Lagos",
  hour: "numeric",
  minute: "2-digit",
});

/** "Sat 27 Dec, 8:00 AM" in Lagos time. */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${dayFmt.format(d).replace(",", "")}, ${timeFmt.format(d)}`;
}

/** A datetime-local value ("2026-12-27T08:00") read as Lagos time (UTC+1) -> UTC ISO. */
export function lagosLocalToUtcIso(local: string): string {
  return new Date(`${local}:00+01:00`).toISOString().replace(".000Z", "Z");
}

export const CATEGORY_STYLE: Record<string, string> = {
  tech: "from-sky-500 to-indigo-500",
  careers: "from-emerald-500 to-teal-600",
  training: "from-amber-500 to-orange-500",
  exam: "from-rose-500 to-pink-600",
  outreach: "from-violet-500 to-purple-600",
};

export const STATUS_LABEL: Record<string, string> = {
  scheduled: "Scheduled",
  in_progress: "On the way",
  completed: "Completed",
};
