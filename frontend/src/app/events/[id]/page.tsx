"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeftIcon, CalendarIcon, ClockIcon, MapPinIcon, SparklesIcon, UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, Loading, LoginPrompt, Page, Person } from "@/components/bits";
import { OfferRideDialog, PayDialog, SponsorDialog } from "@/components/event-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api, errorMessage, type Booking, type Event, type Meta, type Ride } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CATEGORY_STYLE, formatDateTime, naira } from "@/lib/format";
import { cn } from "@/lib/utils";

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
      <Link href="/events" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" /> All events
      </Link>

      {/* Event header */}
      <section className="overflow-hidden rounded-2xl border bg-background shadow-sm">
        <div className={cn("relative bg-linear-to-br px-5 pt-6 pb-5 text-white", CATEGORY_STYLE[event.category] ?? "from-gray-500 to-gray-700")}>
          <div className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-white/10" />
          <span className="relative inline-flex rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-medium capitalize backdrop-blur">
            {event.category}
          </span>
          <h1 className="relative mt-3 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{event.title}</h1>
          <p className="relative mt-1 text-sm text-white/85">Organised by {event.organizer_name}</p>
        </div>
        <div className="grid gap-3 p-5 sm:grid-cols-2">
          <Detail icon={<CalendarIcon className="size-4" />} label="When" value={formatDateTime(event.starts_at)} />
          <Detail icon={<MapPinIcon className="size-4" />} label="Where" value={`${event.venue}, ${event.area}`} />
          {event.description && <p className="text-sm text-muted-foreground sm:col-span-2">{event.description}</p>}
        </div>
      </section>

      {/* Sponsored pool */}
      <section className="relative overflow-hidden rounded-2xl bg-linear-to-br from-emerald-600 to-teal-700 p-5 text-white shadow-sm">
        <SparklesIcon className="pointer-events-none absolute top-4 right-4 size-16 text-white/10" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-5xl font-bold tabular-nums tracking-tight" key={event.sponsored_seats_left}>
              <span className="inline-block animate-in fade-in zoom-in-95 duration-500">{event.sponsored_seats_left}</span>
            </p>
            <p className="mt-1 font-medium">sponsored seats available</p>
            <p className="text-sm text-white/80">Free rides for students and jobseekers, paid for by sponsors.</p>
          </div>
          {user?.role === "sponsor" && meta && (
            <Button className="h-11 bg-white px-5 text-emerald-800 hover:bg-white/90" onClick={() => setDialog("sponsor")}>
              Sponsor seats
            </Button>
          )}
          {user?.role === "driver" && meta && (
            <Button className="h-11 bg-white px-5 text-emerald-800 hover:bg-white/90" onClick={() => setDialog("offer")}>
              Offer a ride
            </Button>
          )}
        </div>
      </section>

      {/* Rides */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Rides to this event</h2>
            {user && rides && (
              <p className="text-sm text-muted-foreground">
                {rides.length} {rides.length === 1 ? "ride" : "rides"}
                {area ? ` from ${area}` : ""}
              </p>
            )}
          </div>
          {user && meta && (
            <select
              aria-label="Filter by pickup area"
              className="h-9 rounded-lg border border-input bg-background px-3 text-sm shadow-xs"
              value={area}
              onChange={(e) => setArea(e.target.value)}
            >
              <option value="">All pickup areas</option>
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
            <article
              key={ride.id}
              className={cn(
                "overflow-hidden rounded-2xl border bg-background shadow-sm",
                ride.sponsored_claimable && "border-emerald-300",
              )}
            >
              {ride.sponsored_claimable && (
                <div className="flex items-center gap-1.5 bg-emerald-50 px-4 py-1.5 text-xs font-medium text-emerald-800">
                  <SparklesIcon className="size-3.5" /> Sponsored seat available
                </div>
              )}
              <div className="space-y-4 p-4">
                <div className="flex items-start justify-between gap-3">
                  <Person person={ride.driver} label="Driver" />
                  <div className="shrink-0 text-right">
                    <p className="text-lg font-bold leading-none">{naira(ride.cost_per_seat)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">per seat</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  <Chip icon={<MapPinIcon className="size-3.5" />}>From {ride.pickup_area}</Chip>
                  <Chip icon={<ClockIcon className="size-3.5" />}>{formatDateTime(ride.departs_at)}</Chip>
                  <Chip icon={<UsersIcon className="size-3.5" />}>
                    {ride.seats_left} of {ride.seats_total} seats left
                  </Chip>
                  <Badge variant="outline" className="capitalize">{ride.band} trip</Badge>
                </div>

                {ride.is_my_ride || ride.my_booking ? (
                  <Button variant="outline" className="h-10 w-full" nativeButton={false} render={<Link href={`/rides/${ride.id}`} />}>
                    {ride.is_my_ride ? "Your ride — open group" : "You're booked — open ride group"}
                  </Button>
                ) : canBook && ride.seats_left > 0 ? (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    {ride.sponsored_claimable && (
                      <Button className="h-11 flex-1 bg-emerald-600 text-base hover:bg-emerald-700" disabled={claiming !== null} onClick={() => claim(ride)}>
                        {claiming === ride.id ? "Claiming…" : "Claim sponsored seat"}
                      </Button>
                    )}
                    <Button variant="outline" className="h-11 flex-1 text-base" disabled={claiming !== null} onClick={() => setPayRide(ride)}>
                      Pay {naira(ride.cost_per_seat)}
                    </Button>
                  </div>
                ) : ride.seats_left === 0 ? (
                  <p className="rounded-lg bg-muted px-3 py-2 text-center text-sm text-muted-foreground">This ride is full.</p>
                ) : null}
              </div>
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

function Detail({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">{icon}</span>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}

function Chip({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
      {icon}
      {children}
    </span>
  );
}
