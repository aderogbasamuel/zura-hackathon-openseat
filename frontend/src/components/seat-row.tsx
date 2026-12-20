import type { Seat } from "@/lib/api";
import { cn } from "@/lib/utils";

const SEAT_LABEL: Record<Seat["kind"], string> = {
  driver: "Driver",
  paid: "Paid seat, taken",
  sponsored: "Sponsored seat, taken",
  open: "Open seat",
};

/**
 * Danfo signature component: every ride as a row of literal seats.
 * Driver = black with initial · paid = tarmac · sponsored = go with initial · open = dashed concrete.
 * The seat map comes from the API (ride.seats); this only draws it.
 */
export function SeatRow({
  seats,
  className,
  heroClaimIndex,
}: {
  seats: Seat[];
  className?: string;
  /** Landing hero only: this sponsored seat starts open and plays the claim animation on load. */
  heroClaimIndex?: number;
}) {
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)} aria-label="Seats in this car">
      {seats.map((seat, i) => (
        <li
          // Keyed by state so a newly claimed seat remounts and plays the 150ms scale-up.
          key={`${i}-${seat.kind}-${seat.initial ?? ""}`}
          title={SEAT_LABEL[seat.kind]}
          className={cn(
            "grid size-9 place-items-center rounded-[6px] text-[20px] leading-none font-bold font-stretch-110%",
            seat.kind === "driver" && "bg-road text-white",
            seat.kind === "paid" && "bg-tarmac",
            seat.kind === "sponsored" &&
              (i === heroClaimIndex ? "hero-seat-claim border-2 border-go bg-go text-white" : "seat-claimed bg-go text-white"),
            seat.kind === "open" && "border-2 border-dashed border-road bg-concrete",
          )}
        >
          <span aria-hidden>{seat.kind === "driver" || seat.kind === "sponsored" ? seat.initial : ""}</span>
          <span className="sr-only">
            {SEAT_LABEL[seat.kind]}
            {seat.initial && seat.kind !== "open" ? ` (${seat.initial})` : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Small key for the seat colours. */
export function SeatLegend() {
  const items: { kind: Seat["kind"]; label: string }[] = [
    { kind: "driver", label: "Driver" },
    { kind: "sponsored", label: "Sponsored" },
    { kind: "paid", label: "Paid" },
    { kind: "open", label: "Open" },
  ];
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-tarmac">
      {items.map((it) => (
        <li key={it.kind} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={cn(
              "size-3.5 rounded-[3px]",
              it.kind === "driver" && "bg-road",
              it.kind === "paid" && "bg-tarmac",
              it.kind === "sponsored" && "bg-go",
              it.kind === "open" && "border-2 border-dashed border-road bg-concrete",
            )}
          />
          {it.label}
        </li>
      ))}
    </ul>
  );
}

/** The one danfo stripe. Only at the bottom of the hero and event headers. */
export function Stripe() {
  return <div className="danfo-stripe" aria-hidden />;
}
