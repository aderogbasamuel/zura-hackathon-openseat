"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ClockIcon, MapPinIcon, SendIcon, StarIcon } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, Loading, LoginPrompt, Page, Person, StatusPill } from "@/components/bits";
import { SeatLegend, SeatRow } from "@/components/seat-row";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorMessage, type Message, type RideDetail, type RideStatus } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime, naira } from "@/lib/format";
import { cn } from "@/lib/utils";

const POLL_MS = 3000;
const STATUS_BUTTON: Record<string, string> = { in_progress: "Start ride", completed: "Complete ride" };
const STATUS_TOAST: Record<string, string> = { in_progress: "Ride started", completed: "Ride completed" };

export default function RidePage() {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const [ride, setRide] = useState<RideDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const loadRide = useCallback(
    () =>
      api<{ ride: RideDetail }>(`/api/rides/${id}`)
        .then((r) => setRide(r.ride))
        .catch((e) => setError(errorMessage(e))),
    [id],
  );

  useEffect(() => {
    if (!user) return;
    api<{ ride: RideDetail }>(`/api/rides/${id}`)
      .then((r) => setRide(r.ride))
      .catch((e) => setError(errorMessage(e)));
  }, [user, id]);

  // The chat poll reports the current status. Refetch the ride when the status changes or a
  // system message arrives (e.g. "Tolu joined the ride"), so profile cards stay current.
  const onStatus = useCallback(
    (status: RideStatus, sawSystemMessage: boolean) => {
      if (ride && (status !== ride.status || sawSystemMessage)) loadRide();
    },
    [ride, loadRide],
  );

  async function advance() {
    if (!ride?.next_status) return;
    setUpdating(true);
    try {
      const r = await api<{ ride: RideDetail }>(`/api/rides/${id}/status`, {
        method: "PATCH",
        body: { status: ride.next_status },
      });
      toast.success(STATUS_TOAST[r.ride.status] ?? "Ride updated");
      setRide(r.ride);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUpdating(false);
    }
  }

  if (authLoading) return <Page><Loading /></Page>;
  if (!user) return <Page><LoginPrompt message="Log in to see this ride." /></Page>;
  if (error) return <Page><EmptyState title="You can't open this ride">{error}</EmptyState></Page>;
  if (!ride) return <Page><Loading /></Page>;

  return (
    <Page className="space-y-6">
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href={`/events/${ride.event.id}`} className="inline-flex h-11 items-center font-bold text-road underline underline-offset-4">
            {ride.event.title}
          </Link>
          <StatusPill status={ride.status} />
        </div>
        <h1 className="text-[40px] sm:text-[64px]">Ride from {ride.pickup_area}</h1>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-tarmac">
          <span className="flex items-center gap-1.5"><ClockIcon className="size-4" aria-hidden />{formatDateTime(ride.departs_at)}</span>
          <span className="flex items-center gap-1.5"><MapPinIcon className="size-4" aria-hidden />To {ride.event.venue}, {ride.event.area}</span>
        </div>
        <div className="space-y-2">
          <SeatRow seats={ride.seats} />
          <SeatLegend />
        </div>
        {ride.my_booking && (
          <p className="text-road">
            {ride.my_booking.seat_type === "sponsored"
              ? "Your seat is sponsored. This ride is free for you."
              : `You paid ${naira(ride.my_booking.amount_naira)} for your seat.`}
          </p>
        )}
        {ride.next_status && (
          <Button size="lg" className="w-full" disabled={updating} onClick={advance}>
            {updating ? "Updating…" : STATUS_BUTTON[ride.next_status]}
          </Button>
        )}
      </section>

      {ride.can_check_in && <CheckinCard bookingId={ride.my_booking!.id} onDone={loadRide} />}
      {ride.my_checkin && (
        <section className="rounded-[16px] bg-concrete p-5 text-road">
          Thanks for checking in. You rated this ride {ride.my_checkin.rating} out of 5.
        </section>
      )}

      <section className="space-y-4 rounded-[16px] bg-concrete p-5">
        <h2 className="text-[28px]">Who&apos;s riding</h2>
        <Person person={ride.driver} label="Driver" />
        {ride.riders.length === 0 ? (
          <p className="text-tarmac">No riders yet. Open seats show as dashed squares above.</p>
        ) : (
          ride.riders.map((r) => <Person key={r.id} person={r} label="Rider" />)
        )}
      </section>

      <Chat rideId={ride.id} myId={user.id} onStatus={onStatus} />
    </Page>
  );
}

function Chat({
  rideId,
  myId,
  onStatus,
}: {
  rideId: number;
  myId: number;
  onStatus: (s: RideStatus, sawSystemMessage: boolean) => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const lastId = useRef(0);
  const list = useRef<HTMLDivElement>(null);
  const onStatusRef = useRef(onStatus);

  useEffect(() => {
    onStatusRef.current = onStatus;
  }, [onStatus]);

  const poll = useCallback(async () => {
    try {
      const r = await api<{ messages: Message[]; status: RideStatus }>(
        `/api/rides/${rideId}/messages?after_id=${lastId.current}`,
      );
      const isFirstLoad = lastId.current === 0;
      const fresh = r.messages.filter((m) => m.id > lastId.current);
      if (fresh.length) {
        lastId.current = fresh[fresh.length - 1].id;
        setMessages((prev) => [...prev, ...fresh]);
      }
      onStatusRef.current(r.status, !isFirstLoad && fresh.some((m) => m.is_system));
    } catch {
      // transient poll errors are ignored; the next poll retries
    }
  }, [rideId]);

  useEffect(() => {
    poll();
    const timer = setInterval(poll, POLL_MS);
    return () => clearInterval(timer);
  }, [poll]);

  // Keep the newest message in view (instant jump, no smooth scrolling: motion is reserved).
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    try {
      await api(`/api/rides/${rideId}/messages`, { method: "POST", body: { body } });
      setBody("");
      await poll();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-[16px] border-2 border-road bg-background">
      <h2 className="border-b-2 border-road px-5 py-4 text-[28px]">Ride group chat</h2>
      <div ref={list} className="max-h-96 min-h-40 space-y-2 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages.length === 0 && <p className="mx-auto py-6 text-center text-tarmac">No messages yet. Say hello to your ride group.</p>}
        {messages.map((m) =>
          m.is_system ? (
            <p key={m.id} className="mx-auto py-1 text-center text-sm text-tarmac">
              {m.body}
            </p>
          ) : (
            <div key={m.id} className={cn("flex flex-col", m.user_id === myId ? "items-end" : "items-start")}>
              {m.user_id !== myId && <span className="mb-0.5 text-sm font-bold text-road">{m.user_name}</span>}
              <p
                className={cn(
                  "max-w-[80%] rounded-[16px] px-4 py-2.5 wrap-break-word",
                  m.user_id === myId ? "bg-road text-white" : "bg-concrete text-road",
                )}
              >
                {m.body}
              </p>
            </div>
          ),
        )}
      </div>
      <form onSubmit={send} className="flex gap-2 border-t-2 border-road p-3">
        <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Message the group" aria-label="Message" maxLength={1000} />
        <Button type="submit" size="icon" disabled={sending || !body.trim()} aria-label="Send message">
          <SendIcon />
        </Button>
      </form>
    </section>
  );
}

function CheckinCard({ bookingId, onDone }: { bookingId: number; onDone: () => void }) {
  const [rating, setRating] = useState(0);
  const [attended, setAttended] = useState(false);
  const [useful, setUseful] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      await api(`/api/bookings/${bookingId}/checkin`, {
        method: "POST",
        body: { rating, attended, useful_connection: useful },
      });
      toast.success("Checked in. Thank you!");
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-[16px] border-2 border-road p-5">
      <div>
        <h2 className="text-[28px]">How did it go?</h2>
        <p className="mt-1 text-tarmac">Your check-in shows sponsors their seats got someone to an opportunity.</p>
      </div>
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
            onClick={() => setRating(n)}
            className="grid size-11 place-items-center rounded-[10px]"
          >
            <StarIcon className={cn("size-8 stroke-road", n <= rating ? "fill-danfo" : "fill-transparent")} />
          </button>
        ))}
      </div>
      <div className="space-y-1">
        <Label className="flex min-h-11 items-center gap-3 text-base font-normal">
          <Checkbox checked={attended} onCheckedChange={(c) => setAttended(c === true)} className="size-5 border-2 border-road" /> I attended
        </Label>
        <Label className="flex min-h-11 items-center gap-3 text-base font-normal">
          <Checkbox checked={useful} onCheckedChange={(c) => setUseful(c === true)} className="size-5 border-2 border-road" /> I made a useful connection
        </Label>
      </div>
      <Button size="lg" className="w-full" disabled={busy || rating === 0} onClick={submit}>
        {busy ? "Checking in…" : rating === 0 ? "Pick a rating first" : "Check in"}
      </Button>
    </section>
  );
}
