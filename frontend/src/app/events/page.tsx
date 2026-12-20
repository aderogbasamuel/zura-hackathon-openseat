"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarIcon, MapPinIcon } from "lucide-react";
import { EmptyState, Loading, Page } from "@/components/bits";
import { Badge } from "@/components/ui/badge";
import { api, errorMessage, type Event } from "@/lib/api";
import { CATEGORY_STYLE, formatDateTime } from "@/lib/format";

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
      <h1 className="text-2xl font-bold tracking-tight">Upcoming events</h1>
      <p className="mt-1 text-sm text-muted-foreground">Find a ride to your next opportunity.</p>
      <div className="mt-5 space-y-3">
        {error ? (
          <EmptyState title="Couldn't load events">{error}</EmptyState>
        ) : events === null ? (
          <Loading />
        ) : events.length === 0 ? (
          <EmptyState title="No upcoming events">Check back soon.</EmptyState>
        ) : (
          events.map((e) => (
            <Link
              key={e.id}
              href={`/events/${e.id}`}
              className="flex overflow-hidden rounded-xl border bg-background transition hover:shadow-md"
            >
              <div className={`w-2 shrink-0 bg-linear-to-b ${CATEGORY_STYLE[e.category] ?? "from-gray-400 to-gray-500"}`} />
              <div className="flex-1 space-y-1.5 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="capitalize">{e.category}</Badge>
                  {e.sponsored_seats_left > 0 && (
                    <Badge className="bg-emerald-600 text-white">{e.sponsored_seats_left} sponsored seats</Badge>
                  )}
                </div>
                <p className="text-lg font-semibold leading-tight">{e.title}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1"><CalendarIcon className="size-3.5" />{formatDateTime(e.starts_at)}</span>
                  <span className="flex items-center gap-1"><MapPinIcon className="size-3.5" />{e.venue}, {e.area}</span>
                </div>
                <p className="text-xs text-muted-foreground">by {e.organizer_name}</p>
              </div>
            </Link>
          ))
        )}
      </div>
    </Page>
  );
}
