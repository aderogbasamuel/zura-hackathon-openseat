"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ClockIcon, MapPinIcon, SendIcon, StarIcon } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, Loading, LoginPrompt, Page, Person, StatusPill } from "@/components/bits";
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
      setRide(r.ride);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUpdating(false);
    }
  }

  if (authLoading) return <Page><Loading /></Page>;
  if (!user) return <Page><LoginPrompt message="Log in to see this ride." /></Page>;
  if (error) return <Page><EmptyState title="Can't open this ride">{error}</EmptyState></Page>;
  if (!ride) return <Page><Loading /></Page>;

  return (
    <Page className="space-y-4">
      <section className="space-y-3 rounded-2xl border bg-background p-5">
        <div className="flex items-center justify-between gap-2">
          <Link href={`/events/${ride.event.id}`} className="text-sm text-muted-foreground hover:underline">
            {ride.event.title}
          </Link>
          <StatusPill status={ride.status} />
        </div>
        <h1 className="text-xl font-bold tracking-tight">Ride from {ride.pickup_area}</h1>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1"><ClockIcon className="size-4" />{formatDateTime(ride.departs_at)}</span>
          <span className="flex items-center gap-1"><MapPinIcon className="size-4" />To {ride.event.venue}, {ride.event.area}</span>
        </div>
        {ride.my_booking && (
          <p className="text-sm">
            Your seat:{" "}
            {ride.my_booking.seat_type === "sponsored" ? (
              <span className="font-medium text-emerald-700">Sponsored — free for you 🎉</span>
            ) : (
              <span className="font-medium">Paid {naira(ride.my_booking.amount_naira)}</span>
            )}
          </p>
        )}
        {ride.next_status && (
          <Button className="h-10 w-full" disabled={updating} onClick={advance}>
            {updating ? "Updating…" : STATUS_BUTTON[ride.next_status]}
          </Button>
        )}
      </section>

      {ride.can_check_in && <CheckinCard bookingId={ride.my_booking!.id} onDone={loadRide} />}
      {ride.my_checkin && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          Thanks for checking in! You rated this ride {ride.my_checkin.rating}/5.
        </section>
      )}

      <section className="space-y-4 rounded-2xl border bg-background p-5">
        <h2 className="font-semibold">Who&apos;s riding</h2>
        <Person person={ride.driver} label="Driver" />
        {ride.riders.length === 0 ? (
          <p className="text-sm text-muted-foreground">No riders yet.</p>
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
  const bottom = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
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
    <section className="overflow-hidden rounded-2xl border bg-background">
      <h2 className="border-b px-5 py-3 font-semibold">Ride group chat</h2>
      <div className="max-h-96 min-h-40 space-y-2 overflow-y-auto px-4 py-4">
        {messages.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No messages yet. Say hi 👋</p>}
        {messages.map((m) =>
          m.is_system ? (
            <p key={m.id} className="py-1 text-center text-xs text-muted-foreground">
              <span className="rounded-full bg-muted px-3 py-1">{m.body}</span>
            </p>
          ) : (
            <div key={m.id} className={cn("flex flex-col", m.user_id === myId ? "items-end" : "items-start")}>
              {m.user_id !== myId && <span className="mb-0.5 text-xs text-muted-foreground">{m.user_name}</span>}
              <p
                className={cn(
                  "max-w-[80%] rounded-2xl px-3 py-2 text-sm wrap-break-word",
                  m.user_id === myId ? "bg-primary text-primary-foreground" : "bg-muted",
                )}
              >
                {m.body}
              </p>
            </div>
          ),
        )}
        <div ref={bottom} />
      </div>
      <form onSubmit={send} className="flex gap-2 border-t p-3">
        <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Message the group" maxLength={1000} className="h-10" />
        <Button type="submit" size="icon" className="size-10" disabled={sending || !body.trim()} aria-label="Send">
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
      toast.success("Checked in — thank you!");
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border-2 border-primary/30 bg-background p-5">
      <div>
        <h2 className="font-semibold">How did it go?</h2>
        <p className="text-sm text-muted-foreground">Your check-in helps sponsors fund more seats.</p>
      </div>
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} stars`} onClick={() => setRating(n)} className="p-1">
            <StarIcon className={cn("size-8", n <= rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")} />
          </button>
        ))}
      </div>
      <div className="space-y-3">
        <Label className="flex items-center gap-2.5 text-sm font-normal">
          <Checkbox checked={attended} onCheckedChange={(c) => setAttended(c === true)} /> I attended
        </Label>
        <Label className="flex items-center gap-2.5 text-sm font-normal">
          <Checkbox checked={useful} onCheckedChange={(c) => setUseful(c === true)} /> I made a useful connection
        </Label>
      </div>
      <Button className="h-10 w-full" disabled={busy || rating === 0} onClick={submit}>
        {busy ? "Submitting…" : rating === 0 ? "Pick a rating" : "Submit check-in"}
      </Button>
    </section>
  );
}
