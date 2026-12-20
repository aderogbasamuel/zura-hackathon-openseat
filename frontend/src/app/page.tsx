import Link from "next/link";
import { Button } from "@/components/ui/button";

const steps = [
  { n: "1", title: "Find your event", text: "Job fairs, tech meetups, bootcamps and exams across Lagos." },
  { n: "2", title: "Join a ride", text: "Pay a fuel share, or claim a seat a sponsor has already paid for." },
  { n: "3", title: "Arrive and connect", text: "Ride with professionals going the same way — some are happy to mentor." },
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12">
      <p className="text-sm font-medium text-primary">OpenSeat · Lagos</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-5xl">
        Every empty seat going to an opportunity is a wasted opportunity.
      </h1>
      <p className="mt-4 max-w-xl text-muted-foreground">
        Drivers heading to events offer seats at a fuel share. Students and jobseekers ride free on
        sponsored seats. Sponsors see exactly who they got there.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button size="lg" className="h-10 px-4" nativeButton={false} render={<Link href="/events" />}>
          Browse events
        </Button>
        <Button size="lg" variant="outline" className="h-10 px-4" nativeButton={false} render={<Link href="/login" />}>
          Log in
        </Button>
      </div>
      <div className="mt-12 grid gap-3 sm:grid-cols-3">
        {steps.map((s) => (
          <div key={s.n} className="rounded-xl border bg-background p-4">
            <span className="grid size-7 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
              {s.n}
            </span>
            <p className="mt-3 font-medium">{s.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
          </div>
        ))}
      </div>
    </main>
  );
}
