"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { EmptyState, Loading, LoginPrompt, Page, StatusPill } from "@/components/bits";
import { Badge } from "@/components/ui/badge";
import { api, errorMessage, type MyRide } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";

export default function MyRidesPage() {
  const { user, loading } = useAuth();
  const [rides, setRides] = useState<MyRide[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    api<{ rides: MyRide[] }>("/api/me/rides")
      .then((r) => setRides(r.rides))
      .catch((e) => setError(errorMessage(e)));
  }, [user]);

  return (
    <Page>
      <h1 className="text-2xl font-bold tracking-tight">My rides</h1>
      <div className="mt-5 space-y-3">
        {loading ? (
          <Loading />
        ) : !user ? (
          <LoginPrompt message="Log in to see your rides." />
        ) : error ? (
          <EmptyState title="Couldn't load your rides">{error}</EmptyState>
        ) : rides === null ? (
          <Loading />
        ) : rides.length === 0 ? (
          <EmptyState title="No rides yet">
            <Link href="/events" className="underline">Find an event</Link> and join or offer a ride.
          </EmptyState>
        ) : (
          rides.map((r) => (
            <Link key={`${r.my_role}-${r.id}`} href={`/rides/${r.id}`} className="flex items-center gap-3 rounded-xl border bg-background p-4 transition hover:shadow-md">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill status={r.status} />
                  <Badge variant="outline">{r.my_role === "driver" ? "You're driving" : r.my_booking?.seat_type === "sponsored" ? "Sponsored seat" : "Paid seat"}</Badge>
                  {r.can_check_in && <Badge className="bg-amber-500 text-white">Check in</Badge>}
                </div>
                <p className="font-semibold">{r.event.title}</p>
                <p className="text-sm text-muted-foreground">From {r.pickup_area} · {formatDateTime(r.departs_at)}</p>
              </div>
              <ChevronRightIcon className="size-5 text-muted-foreground" />
            </Link>
          ))
        )}
      </div>
    </Page>
  );
}
