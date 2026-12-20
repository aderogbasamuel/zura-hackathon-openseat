"use client";

import { useState } from "react";
import { toast } from "sonner";
import { MockPay } from "@/components/mock-pay";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorMessage, type Event, type Meta, type User } from "@/lib/api";
import { lagosLocalToUtcIso, naira } from "@/lib/format";

const selectClass =
  "h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

/** Sponsor seats: choose seats + cap, see total, then mock pay. */
export function SponsorDialog({
  open,
  onOpenChange,
  event,
  meta,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: Event;
  meta: Meta;
  onDone: () => void;
}) {
  const [seats, setSeats] = useState("20");
  const [cap, setCap] = useState(String(meta.sponsor_caps[1] ?? meta.sponsor_caps[0]));
  const [step, setStep] = useState<"form" | "pay">("form");
  const seatsNum = Number.parseInt(seats, 10) || 0;
  const total = seatsNum * Number(cap);

  function close(next: boolean) {
    onOpenChange(next);
    if (!next) setStep("form");
  }

  async function submit() {
    try {
      await api("/api/sponsorships", {
        method: "POST",
        body: { event_id: event.id, seats_funded: seatsNum, cap_per_seat: Number(cap) },
      });
      toast.success(`You funded ${seatsNum} seats to ${event.title} 🎉`);
      close(false);
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
      setStep("form");
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sponsor seats</DialogTitle>
          <DialogDescription>Fund free rides to {event.title} for students and jobseekers.</DialogDescription>
        </DialogHeader>
        {step === "form" ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="seats">Number of seats</Label>
              <Input id="seats" type="number" inputMode="numeric" min={1} max={meta.max_sponsored_seats} value={seats} onChange={(e) => setSeats(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cap">Cap per seat</Label>
              <select id="cap" className={selectClass} value={cap} onChange={(e) => setCap(e.target.value)}>
                {meta.sponsor_caps.map((c) => (
                  <option key={c} value={c}>{naira(c)}</option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">Covers any ride costing up to this amount.</p>
            </div>
            <div className="flex items-baseline justify-between rounded-lg bg-muted px-3 py-2.5">
              <span className="text-sm text-muted-foreground">Total</span>
              <span className="text-xl font-bold">{naira(total)}</span>
            </div>
            <Button className="h-10 w-full" disabled={seatsNum < 1} onClick={() => setStep("pay")}>
              Continue to payment
            </Button>
          </div>
        ) : (
          <MockPay amount={total} description={`${seatsNum} sponsored seats × ${naira(Number(cap))}`} onPaid={submit} onCancel={() => setStep("form")} />
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Driver offers a ride to this event. Validation (band cap etc.) is done by the API. */
export function OfferRideDialog({
  open,
  onOpenChange,
  event,
  meta,
  user,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: Event;
  meta: Meta;
  user: User;
  onDone: () => void;
}) {
  const [area, setArea] = useState(user.pickup_area ?? meta.areas[0]?.name ?? "");
  const [departs, setDeparts] = useState("");
  const [seats, setSeats] = useState("3");
  const [cost, setCost] = useState("");
  const [busy, setBusy] = useState(false);
  const maxCap = Math.max(...meta.bands.map((b) => b.cap));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/rides", {
        method: "POST",
        body: {
          event_id: event.id,
          pickup_area: area,
          departs_at: departs ? lagosLocalToUtcIso(departs) : "",
          seats_total: Number(seats),
          cost_per_seat: Number(cost),
          direction: "to_event",
        },
      });
      toast.success("Your ride is listed");
      onOpenChange(false);
      onDone();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Offer a ride</DialogTitle>
          <DialogDescription>Share your trip to {event.title} and recover fuel costs.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <div className="space-y-1.5">
            <Label htmlFor="area">Pickup area</Label>
            <select id="area" className={selectClass} value={area} onChange={(e) => setArea(e.target.value)}>
              {meta.areas.map((a) => (
                <option key={a.name} value={a.name}>{a.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="departs">Departure (Lagos time)</Label>
            <Input id="departs" type="datetime-local" value={departs} onChange={(e) => setDeparts(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ride-seats">Seats</Label>
              <select id="ride-seats" className={selectClass} value={seats} onChange={(e) => setSeats(e.target.value)}>
                {Array.from({ length: meta.max_seats_per_ride }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cost">Cost per seat (₦)</Label>
              <Input id="cost" type="number" inputMode="numeric" min={meta.min_cost_per_seat} max={maxCap} value={cost} onChange={(e) => setCost(e.target.value)} required />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Fuel share only: {naira(meta.min_cost_per_seat)} up to{" "}
            {meta.bands.map((b) => `${naira(b.cap)} (${b.name})`).join(", ")} depending on distance.
          </p>
          <Button type="submit" className="h-10 w-full" disabled={busy}>
            {busy ? "Listing…" : "List my ride"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Rider pays for a seat via the mock checkout, then books it. */
export function PayDialog({
  open,
  onOpenChange,
  amount,
  description,
  onPaid,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  amount: number;
  description: string;
  onPaid: () => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Confirm payment</DialogTitle>
        </DialogHeader>
        <MockPay amount={amount} description={description} onPaid={onPaid} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
