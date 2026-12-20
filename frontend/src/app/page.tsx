import Link from "next/link";
import { GoPill, MentorTag } from "@/components/bits";
import { SeatRow, Stripe } from "@/components/seat-row";
import { UpcomingEvents } from "@/components/upcoming-events";
import { Button } from "@/components/ui/button";
import type { Seat } from "@/lib/api";

// Illustration for the hero card: Kemi driving, Tolu's seat (index 1) is claimed on page load.
const HERO_SEATS: Seat[] = [
  { kind: "driver", initial: "K" },
  { kind: "sponsored", initial: "T" },
  { kind: "open", initial: null },
  { kind: "open", initial: null },
];

// Parallel roles, not steps (PRD §2 personas).
const ROLES = [
  {
    heading: "Riders",
    does: "Tolu, a UNILAG student in Ikorodu, claims a sponsored seat to Lagos Tech Fest.",
    gets: "A free ride, a ride group, and maybe a mentor on the way.",
  },
  {
    heading: "Drivers",
    does: "Kemi, a product manager already driving to Yaba, offers her three empty seats.",
    gets: "Her fuel cost back, and the chance to help someone into tech.",
  },
  {
    heading: "Sponsors",
    does: "A fintech CSR team funds 20 seats for students and jobseekers.",
    gets: "A live dashboard of who rode, who attended and who made a connection.",
  },
];

export default function Home() {
  return (
    <main className="flex-1">
      {/* Hero: full-bleed danfo yellow, ends in the stripe */}
      <section className="bg-danfo">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-10 pb-12 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-14 lg:pt-16 lg:pb-16">
          <div>
            <h1 className="text-[40px] lg:text-[64px]">
              Every empty seat going to an opportunity is a wasted opportunity.
            </h1>
            <p className="mt-5 text-[20px] text-road">
              Students and jobseekers in Lagos ride free to job fairs, meetups and exams, in seats sponsors pay for.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" nativeButton={false} render={<Link href="/events" />}>
                Find a ride to an event
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="bg-transparent hover:bg-white"
                nativeButton={false}
                render={<Link href="/events" />}
              >
                Sponsor seats
              </Button>
            </div>
          </div>

          {/* One big ride card */}
          <article className="space-y-4 rounded-[16px] border-2 border-road bg-background p-5 sm:p-6" aria-label="Example ride">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[20px] sm:text-[28px]">Ikorodu to Lagos Tech Fest</h3>
                <p className="text-tarmac">Sat 8:00 AM</p>
              </div>
              <p className="type-heading shrink-0 text-[20px]">₦2,500</p>
            </div>
            <div>
              <p className="font-bold text-road">Kemi Balogun, driver</p>
              <p className="text-tarmac">Product manager</p>
            </div>
            <MentorTag tag="Happy to chat about careers in product" />
            <SeatRow seats={HERO_SEATS} heroClaimIndex={1} />
            <p className="hero-caption flex flex-wrap items-center gap-2">
              <GoPill>Sponsored seat claimed</GoPill>
              <span className="text-sm text-tarmac">Tolu, student, rides free</span>
            </p>
          </article>
        </div>
        <Stripe />
      </section>

      {/* Three roles, side by side */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-[28px] lg:text-[40px]">One car, three people better off</h2>
        <div className="mt-8 grid gap-8 md:grid-cols-3 md:gap-6">
          {ROLES.map((r) => (
            <div key={r.heading} className="border-t-2 border-road pt-4">
              <h3 className="text-[28px]">{r.heading}</h3>
              <p className="mt-2 text-tarmac">{r.does}</p>
              <p className="mt-2 text-road">
                <span className="font-bold">They get: </span>
                {r.gets}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Upcoming events */}
      <section className="mx-auto max-w-6xl px-4 pb-14">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-[28px] lg:text-[40px]">Upcoming events</h2>
          <Link href="/events" className="inline-flex h-11 items-center font-bold text-road underline underline-offset-4">
            See all events
          </Link>
        </div>
        <div className="mt-6">
          <UpcomingEvents />
        </div>
      </section>

      {/* Sponsor band */}
      <section className="bg-concrete">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-12 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[28px] lg:text-[40px]">Fund 20 seats to Lagos Tech Fest for ₦50,000.</h2>
            <p className="mt-3 text-[20px] text-road">See exactly who rode, who attended and who made a connection.</p>
          </div>
          <Button size="lg" className="shrink-0 self-start lg:self-auto" nativeButton={false} render={<Link href="/events" />}>
            Sponsor seats
          </Button>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-8">
        <span className="type-display text-[20px]">OpenSeat</span>
        <span className="text-sm text-tarmac">Built in Lagos</span>
      </footer>
    </main>
  );
}
