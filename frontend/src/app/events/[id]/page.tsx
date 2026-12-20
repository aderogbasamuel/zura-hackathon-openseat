"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CalendarIcon, ClockIcon, MapPinIcon, UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, Loading, LoginPrompt, Page, Person } from "@/components/bits";
import { OfferRideDialog, PayDialog, SponsorDialog } from "@/components/event-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api, errorMessage, type Booking, type Event, type Meta, type Ride } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CATEGORY_STYLE, formatDateTime, naira } from "@/lib/format";

export default function EventPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [event, setEvent] = useState<Event | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [rides, setRides] = useState<Ride[] | null>(null);
  const [area, setArea] = useState("");
  const [dialog, setDialog] = useState<"sponsor" | "offer" | null>(null);
  const [payRide, setPayRide] = useState<Ride | null>(null);
  const [claiming, setClaiming] = useState<number | null>(null);

  const loadEvent = useCallback(
    () =>
      api<{ event: Event }>(`/api/events/${id}`)
        .then((r) => setEvent(r.event))
        .catch((e) => setError(errorMessage(e))),
    [id],
  );

  const loadRides = useCallback(() => {
    const q = area ? `?area=${encodeURIComponent(area)}` : "";
    return api<{ rides: Ride[] }>(`/api/events/${id}/rides${q}`)
      .then((r) => setRides(r.rides))
      .catch((e) => toast.error(errorMessage(e)));
  }, [id, area]);

  useEffect(() => {
    api<{ event: Event }>(`/api/events/${id}`)
      .then((r) => setEvent(r.event))
      .catch((e) => setError(errorMessage(e)));
    api<Meta>("/api/meta").then(setMeta).catch(() => {});
  }, [id]);

  useEffect(() => {
    if (!user) return;
    const q = area ? `?area=${encodeURIComponent(area)}` : "";
    api<{ rides: Ride[] }>(`/api/events/${id}/rides${q}`)
      .then((r) => setRides(r.rides))
      .catch((e) => toast.error(errorMessage(e)));
  }, [id, area, user]);

  async function book(ride: Ride, seatType: "paid" | "sponsored") {
    const r = await api<{ booking: Booking; ride_id: number }>(`/api/rides/${ride.id}/bookings`, {
      method: "POST",
      body: { seat_type: seatType },
    });
    toast.success(seatType === "sponsored" ? "Sponsored seat confirmed 🎉" : "Seat booked");
    router.push(`/rides/${r.ride_id}`);
  }

  async function claim(ride: Ride) {
    setClaiming(ride.id);
    try {
      await book(ride, "sponsored");
    } catch (e) {
      toast.error(errorMessage(e));
      setClaiming(null);
    }
  }

  async function payAndBook() {
    if (!payRide) return;
    try {
      await book(payRide, "paid");
    } catch (e) {
      toast.error(errorMessage(e));
      setPayRide(null);
    }
  }

  if (error) return <Page><EmptyState title="Couldn't load this event">{error}</EmptyState></Page>;
  if (!event) return <Page><Loading /></Page>;

  const canBook = user && user.role !== "sponsor";

  return (
    <Page className="space-y-6">
      {/* Event header */}
      <section className="overflow-hidden rounded-2xl border bg-background">
        <div className={`h-2 bg-linear-to-r ${CATEGORY_STYLE[event.category] ?? "from-gray-400 to-gray-500"}`} />
        <div className="space-y-3 p-5">
          <Badge variant="outline" className="capitalize">{event.category}</Badge>
          <h1 className="text-2xl font-bold leading-tight tracking-tight">{event.title}</h1>
          <div className="space-y-1 text-sm text-muted-foreground">
            <p className="flex items-center gap-1.5"><CalendarIcon className="size-4" />{formatDateTime(event.starts_at)}</p>
            <p className="flex items-center gap-1.5"><MapPinIcon className="size-4" />{event.venue}, {event.area}</p>
            <p className="flex items-center gap-1.5"><UsersIcon className="size-4" />Organised by {event.organizer_name}</p>
          </div>
          {event.description && <p className="text-sm">{event.description}</p>}
        </div>
        <div className="flex flex-col gap-3 border-t bg-emerald-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-4xl font-bold text-emerald-700">{event.sponsored_seats_left}</p>
            <p className="text-sm font-medium text-emerald-800">sponsored seats available</p>
          </div>
          {user?.role === "sponsor" && meta && (
            <Button className="h-10 px-4" onClick={() => setDialog("sponsor")}>Sponsor seats</Button>
          )}
          {user?.role === "driver" && meta && (
            <Button className="h-10 px-4" onClick={() => setDialog("offer")}>Offer a ride</Button>
          )}
        </div>
      </section>

      {/* Rides */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Rides to this event</h2>
          {user && meta && (
            <select
              aria-label="Filter by pickup area"
              className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
              value={area}
              onChange={(e) => setArea(e.target.value)}
            >
              <option value="">All areas</option>
              {meta.areas.map((a) => (
                <option key={a.name} value={a.name}>{a.name}</option>
              ))}
            </select>
          )}
        </div>

        {authLoading ? (
          <Loading />
        ) : !user ? (
          <LoginPrompt message="Log in to see rides to this event." />
        ) : rides === null ? (
          <Loading />
        ) : rides.length === 0 ? (
          <EmptyState title={area ? `No rides from ${area} yet` : "No rides yet"}>
            {user.role === "driver" ? "Be the first to offer one." : "Check back soon — drivers add rides daily."}
          </EmptyState>
        ) : (
          rides.map((ride) => (
            <article key={ride.id} className="space-y-4 rounded-xl border bg-background p-4">
              <Person person={ride.driver} label="Driver" />
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <span className="flex items-center gap-1"><MapPinIcon className="size-3.5 text-muted-foreground" />From {ride.pickup_area}</span>
                <span className="flex items-center gap-1"><ClockIcon className="size-3.5 text-muted-foreground" />{formatDateTime(ride.departs_at)}</span>
                <span className="flex items-center gap-1"><UsersIcon className="size-3.5 text-muted-foreground" />{ride.seats_left} of {ride.seats_total} seats left</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-semibold">{naira(ride.cost_per_seat)}</span>
                <span className="text-xs text-muted-foreground">per seat · {ride.band} trip</span>
                {ride.sponsored_claimable && (
                  <Badge className="bg-emerald-600 text-white">Sponsored seat available</Badge>
                )}
              </div>

              {ride.is_my_ride || ride.my_booking ? (
                <Button variant="outline" className="h-9 w-full" nativeButton={false} render={<Link href={`/rides/${ride.id}`} />}>
                  {ride.is_my_ride ? "Your ride — open group" : "You're booked — open ride group"}
                </Button>
              ) : canBook && ride.seats_left > 0 ? (
                <div className="flex flex-col gap-2 sm:flex-row">
                  {ride.sponsored_claimable && (
                    <Button className="h-10 flex-1 bg-emerald-600 hover:bg-emerald-700" disabled={claiming !== null} onClick={() => claim(ride)}>
                      {claiming === ride.id ? "Claiming…" : "Claim sponsored seat"}
                    </Button>
                  )}
                  <Button variant="outline" className="h-10 flex-1" disabled={claiming !== null} onClick={() => setPayRide(ride)}>
                    Pay {naira(ride.cost_per_seat)}
                  </Button>
                </div>
              ) : ride.seats_left === 0 ? (
                <p className="text-sm text-muted-foreground">This ride is full.</p>
              ) : null}
            </article>
          ))
        )}
      </section>

      {meta && user?.role === "sponsor" && (
        <SponsorDialog open={dialog === "sponsor"} onOpenChange={(o) => setDialog(o ? "sponsor" : null)} event={event} meta={meta} onDone={loadEvent} />
      )}
      {meta && user?.role === "driver" && (
        <OfferRideDialog
          open={dialog === "offer"}
          onOpenChange={(o) => setDialog(o ? "offer" : null)}
          event={event}
          meta={meta}
          user={user}
          onDone={loadRides}
        />
      )}
      <PayDialog
        open={payRide !== null}
        onOpenChange={(o) => !o && setPayRide(null)}
        amount={payRide?.cost_per_seat ?? 0}
        description={payRide ? `Seat with ${payRide.driver.name.split(" ")[0]} from ${payRide.pickup_area}` : ""}
        onPaid={payAndBook}
      />
    </Page>
  );
}
