"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CalendarIcon, ClockIcon, MapPinIcon } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, GoPill, Loading, LoginPrompt, MentorTag, Page, VerifiedBadge } from "@/components/bits";
import { OfferRideDialog, PayDialog, SponsorDialog } from "@/components/event-dialogs";
import { SeatRow, Stripe } from "@/components/seat-row";
import { Button } from "@/components/ui/button";
import { api, errorMessage, type Booking, type Event, type Meta, type Ride } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CATEGORY_LABEL, formatDateTime, naira } from "@/lib/format";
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
    toast.success(seatType === "sponsored" ? "Seat claimed" : "Seat booked");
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

  if (error) return <Page><EmptyState title="We couldn't load this event">{error}</EmptyState></Page>;
  if (!event) return <Page><Loading /></Page>;

  const canBook = user && user.role !== "sponsor";
  const seatsLeft = event.sponsored_seats_left;

  return (
    <main className="flex-1">
      {/* Yellow header block: the one big yellow area on this screen */}
      <section className="bg-danfo">
        <div className="mx-auto max-w-3xl px-4 pt-6 pb-8">
          <Link href="/events" className="inline-flex h-11 items-center font-bold text-road underline underline-offset-4">
            All events
          </Link>
          <p className="mt-2 font-bold text-road">
            {CATEGORY_LABEL[event.category] ?? event.category} · by {event.organizer_name}
          </p>
          <h1 className="mt-2 text-[40px] sm:text-[64px]">{event.title}</h1>
          <div className="mt-4 space-y-1 text-road">
            <p className="flex items-center gap-2"><CalendarIcon className="size-5" aria-hidden />{formatDateTime(event.starts_at)}</p>
            <p className="flex items-center gap-2"><MapPinIcon className="size-5" aria-hidden />{event.venue}, {event.area}</p>
          </div>
          <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <p className="type-display text-[40px] sm:text-[64px]">
              {seatsLeft} <span className="block text-[20px] sm:text-[28px]">sponsored {seatsLeft === 1 ? "seat" : "seats"} available</span>
            </p>
            {user?.role === "sponsor" && meta && (
              <Button size="lg" onClick={() => setDialog("sponsor")}>Sponsor seats</Button>
            )}
            {user?.role === "driver" && meta && (
              <Button size="lg" onClick={() => setDialog("offer")}>Offer a ride</Button>
            )}
          </div>
        </div>
        <Stripe />
      </section>

      <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
        <div>
          <h2 className="text-[28px]">Rides to this event</h2>
          {event.description && <p className="mt-1 text-tarmac">{event.description}</p>}
        </div>

        {/* Area filter as pill tabs */}
        {user && meta && (
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Filter by pickup area">
            {[{ name: "" }, ...meta.areas].map((a) => {
              const active = area === a.name;
              return (
                <button
                  key={a.name || "all"}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setArea(a.name)}
                  className={cn(
                    "h-11 shrink-0 rounded-full border-2 border-road px-4 font-bold whitespace-nowrap font-stretch-110%",
                    active ? "bg-road text-white" : "bg-background text-road hover:bg-concrete",
                  )}
                >
                  {a.name || "All areas"}
                </button>
              );
            })}
          </div>
        )}

        {authLoading ? (
          <Loading />
        ) : !user ? (
          <LoginPrompt message="Log in to see rides to this event." />
        ) : rides === null ? (
          <Loading />
        ) : rides.length === 0 ? (
          <EmptyState title={area ? `No rides from ${area} yet.` : "No rides yet."}>
            {area
              ? "Try another area, or check back tomorrow."
              : user.role === "driver"
                ? "Going anyway? Offer the first ride."
                : "Drivers add rides every day. Check back soon."}
          </EmptyState>
        ) : (
          <div className="space-y-4">
            {rides.map((ride) => (
              <RideCard
                key={ride.id}
                ride={ride}
                canBook={!!canBook}
                claiming={claiming}
                onClaim={() => claim(ride)}
                onPay={() => setPayRide(ride)}
              />
            ))}
          </div>
        )}
      </div>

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
    </main>
  );
}

function RideCard({
  ride,
  canBook,
  claiming,
  onClaim,
  onPay,
}: {
  ride: Ride;
  canBook: boolean;
  claiming: number | null;
  onClaim: () => void;
  onPay: () => void;
}) {
  return (
    <article className="space-y-4 rounded-[16px] border-2 border-road bg-background p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[20px]">{ride.driver.name}</h3>
            {ride.driver.verified && <VerifiedBadge />}
          </div>
          {ride.driver.occupation && <p className="text-tarmac">{ride.driver.occupation}</p>}
        </div>
        <div className="shrink-0 text-right">
          {ride.sponsored_claimable ? (
            <GoPill>Sponsored seat available</GoPill>
          ) : (
            <p className="type-heading text-[20px]">{naira(ride.cost_per_seat)}</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-tarmac">
        <span className="flex items-center gap-1.5"><MapPinIcon className="size-4" aria-hidden />From {ride.pickup_area}</span>
        <span className="flex items-center gap-1.5"><ClockIcon className="size-4" aria-hidden />{formatDateTime(ride.departs_at)}</span>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <SeatRow seats={ride.seats} />
        <span className="text-sm text-tarmac">
          {ride.seats_left} of {ride.seats_total} {ride.seats_total === 1 ? "seat" : "seats"} open
        </span>
      </div>

      {ride.mentor_tag && <MentorTag tag={ride.mentor_tag} />}

      {ride.is_my_ride || ride.my_booking ? (
        <Button variant="outline" className="w-full" nativeButton={false} render={<Link href={`/rides/${ride.id}`} />}>
          Open your ride group
        </Button>
      ) : canBook && ride.seats_left > 0 ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          {ride.sponsored_claimable && (
            <Button size="lg" className="flex-1" disabled={claiming !== null} onClick={onClaim}>
              {claiming === ride.id ? "Claiming your seat…" : "Claim sponsored seat"}
            </Button>
          )}
          <Button size="lg" variant="outline" className="flex-1" disabled={claiming !== null} onClick={onPay}>
            Pay {naira(ride.cost_per_seat)}
          </Button>
        </div>
      ) : ride.seats_left === 0 ? (
        <p className="rounded-[10px] bg-concrete px-3 py-2.5 text-center text-tarmac">This car is full. Try another ride.</p>
      ) : null}
    </article>
  );
}
