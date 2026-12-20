"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GoPill } from "@/components/bits";
import { api, errorMessage, type Event } from "@/lib/api";
import { formatDateTime } from "@/lib/format";

/** The next 3 events from GET /api/events (already sorted soonest first by the API). */
export function UpcomingEvents() {
  const [events, setEvents] = useState<Event[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ events: Event[] }>("/api/events")
      .then((r) => setEvents(r.events.slice(0, 3)))
      .catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) {
    return <p className="rounded-[16px] bg-concrete p-5 text-tarmac">We couldn&apos;t load events right now. {error}</p>;
  }
  if (events === null) {
    return <p className="rounded-[16px] bg-concrete p-5 text-tarmac">Loading events…</p>;
  }
  if (events.length === 0) {
    return <p className="rounded-[16px] bg-concrete p-5 text-tarmac">No upcoming events yet. Check back soon.</p>;
  }

  return (
    <ul className="overflow-hidden rounded-[16px] bg-concrete">
      {events.map((e, i) => (
        <li key={e.id} className={i > 0 ? "border-t-2 border-background" : undefined}>
          <Link
            href={`/events/${e.id}`}
            className="flex flex-col gap-2 p-5 hover:bg-[#e2e3dc] sm:flex-row sm:items-center sm:justify-between sm:gap-6"
          >
            <div className="min-w-0">
              <h3 className="text-[20px]">{e.title}</h3>
              <p className="text-tarmac">
                {e.area} · {formatDateTime(e.starts_at)}
              </p>
            </div>
            <div className="shrink-0">
              {e.sponsored_seats_left > 0 ? (
                <GoPill>{e.sponsored_seats_left} sponsored seats</GoPill>
              ) : (
                <span className="text-sm font-bold text-road">0 sponsored seats</span>
              )}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
