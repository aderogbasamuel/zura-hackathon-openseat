import Link from "next/link";
import { SeatRow, Stripe } from "@/components/seat-row";
import { Button } from "@/components/ui/button";
import type { Seat } from "@/lib/api";

// Illustration only: a car with the driver, one sponsored seat taken and two open seats.
const HERO_SEATS: Seat[] = [
  { kind: "driver", initial: "K" },
  { kind: "sponsored", initial: "T" },
  { kind: "open", initial: null },
  { kind: "open", initial: null },
];

const steps = [
  { title: "Find your event", text: "Job fairs, tech meetups, bootcamps and exams across Lagos." },
  { title: "Take a seat", text: "Pay a fuel share, or claim a seat a sponsor has already paid for." },
  { title: "Arrive and connect", text: "Ride with people going the same way. Some are happy to mentor." },
];

export default function Home() {
  return (
    <main className="flex-1">
      <section className="bg-danfo">
        <div className="hero-rise mx-auto max-w-3xl px-4 pt-10 pb-12">
          <p className="font-bold text-road font-stretch-110%">OpenSeat · Lagos</p>
          <h1 className="mt-3 text-[40px] sm:text-[64px]">
            Every empty seat going to an opportunity is a wasted opportunity.
          </h1>
          <p className="mt-5 text-[20px] text-road">
            Drivers heading to events share seats at a fuel price. Students and jobseekers ride free on
            seats sponsors have paid for.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
            <SeatRow seats={HERO_SEATS} />
            <p className="text-sm text-road">Kemi&apos;s car to Lagos Tech Fest: one seat sponsored, two still open.</p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" nativeButton={false} render={<Link href="/events" />}>
              Find a ride
            </Button>
            <Button size="lg" variant="outline" nativeButton={false} render={<Link href="/login" />}>
              Log in
            </Button>
          </div>
        </div>
        <Stripe />
      </section>

      <section className="mx-auto max-w-3xl px-4 py-10">
        <h2 className="text-[28px]">How it works</h2>
        <ol className="mt-5 grid gap-3 sm:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="rounded-[16px] bg-concrete p-5">
              <span className="grid size-9 place-items-center rounded-[6px] bg-road text-[20px] font-bold text-white font-stretch-110%">
                {i + 1}
              </span>
              <h3 className="mt-3 text-[20px]">{s.title}</h3>
              <p className="mt-1 text-tarmac">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
