"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarIcon, MapPinIcon } from "lucide-react";
import { EmptyState, GoPill, Loading, Page } from "@/components/bits";
import { api, errorMessage, type Event } from "@/lib/api";
import { CATEGORY_LABEL, formatDateTime } from "@/lib/format";

export default function EventsPage() {
  const [events, setEvents] = useState<Event[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ events: Event[] }>("/api/events")
      .then((r) => setEvents(r.events))
      .catch((e) => setError(errorMessage(e)));
  }, []);

  return (
    <Page>
      <h1 className="text-[40px] sm:text-[64px]">Upcoming events</h1>
      <p className="mt-2 text-tarmac">Pick an event and find a car going your way.</p>
      <div className="mt-6 space-y-3">
        {error ? (
          <EmptyState title="We couldn't load events">{error}</EmptyState>
        ) : events === null ? (
          <Loading />
        ) : events.length === 0 ? (
          <EmptyState title="No upcoming events yet">Check back soon. New events are added every week.</EmptyState>
        ) : (
          events.map((e) => (
            <Link
              key={e.id}
              href={`/events/${e.id}`}
              className="block rounded-[16px] bg-concrete p-5 hover:bg-[#e2e3dc]"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-road">{CATEGORY_LABEL[e.category] ?? e.category}</span>
                {e.sponsored_seats_left > 0 && <GoPill>{e.sponsored_seats_left} sponsored seats</GoPill>}
              </div>
              <h3 className="mt-2 text-[20px]">{e.title}</h3>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-tarmac">
                <span className="flex items-center gap-1.5"><CalendarIcon className="size-4" aria-hidden />{formatDateTime(e.starts_at)}</span>
                <span className="flex items-center gap-1.5"><MapPinIcon className="size-4" aria-hidden />{e.venue}, {e.area}</span>
              </div>
            </Link>
          ))
        )}
      </div>
    </Page>
  );
}
