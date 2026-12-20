"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState, Loading, LoginPrompt, Page, StatusPill } from "@/components/bits";
import { SeatRow } from "@/components/seat-row";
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
      <h1 className="text-[40px] sm:text-[64px]">My rides</h1>
      <div className="mt-6 space-y-3">
        {loading ? (
          <Loading />
        ) : !user ? (
          <LoginPrompt message="Log in to see your rides." />
        ) : error ? (
          <EmptyState title="We couldn't load your rides">{error}</EmptyState>
        ) : rides === null ? (
          <Loading />
        ) : rides.length === 0 ? (
          <EmptyState title="No rides yet.">
            <Link href="/events" className="font-bold text-road underline underline-offset-4">Find an event</Link> and claim a seat or offer a ride.
          </EmptyState>
        ) : (
          rides.map((r) => (
            <Link key={`${r.my_role}-${r.id}`} href={`/rides/${r.id}`} className="block space-y-3 rounded-[16px] bg-concrete p-5 hover:bg-[#e2e3dc]">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status={r.status} />
                <span className="text-sm font-bold text-road">
                  {r.my_role === "driver" ? "You're driving" : r.my_booking?.seat_type === "sponsored" ? "Sponsored seat" : "Paid seat"}
                </span>
                {r.can_check_in && <span className="text-sm font-bold text-road underline underline-offset-4">Check in now</span>}
              </div>
              <div>
                <h3 className="text-[20px]">{r.event.title}</h3>
                <p className="text-tarmac">From {r.pickup_area} · {formatDateTime(r.departs_at)}</p>
              </div>
              <SeatRow seats={r.seats} />
            </Link>
          ))
        )}
      </div>
    </Page>
  );
}
