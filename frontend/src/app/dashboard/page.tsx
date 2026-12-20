"use client";

import { useEffect, useState } from "react";
import { ArmchairIcon, BanknoteIcon, HandshakeIcon, UsersIcon } from "lucide-react";
import { EmptyState, Loading, LoginPrompt, Page } from "@/components/bits";
import { api, errorMessage, type Impact } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { naira } from "@/lib/format";
import { cn } from "@/lib/utils";

const REFRESH_MS = 5000;

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const [impact, setImpact] = useState<Impact | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isSponsor = user?.role === "sponsor";

  useEffect(() => {
    if (!isSponsor) return;
    let cancelled = false;
    async function load() {
      try {
        const r = await api<Impact>("/api/sponsors/me/impact");
        if (!cancelled) {
          setImpact(r);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(errorMessage(e));
      }
    }
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isSponsor]);

  if (loading) return <Page><Loading /></Page>;
  if (!user) return <Page><LoginPrompt message="Log in as a sponsor to see your impact." /></Page>;
  if (!isSponsor) return <Page><EmptyState title="The impact dashboard is for sponsors." /></Page>;
  if (error && !impact) return <Page><EmptyState title="Couldn't load your impact">{error}</EmptyState></Page>;
  if (!impact) return <Page><Loading /></Page>;

  const t = impact.totals;

  return (
    <Page className="space-y-5">
      <div className="flex items-end justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-primary">{user.name}</p>
          <h1 className="text-2xl font-bold tracking-tight">Your impact</h1>
        </div>
        <span className="flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-xs text-muted-foreground">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
          </span>
          Live
        </span>
      </div>

      {/* Hero: seats used out of funded */}
      <section className="rounded-2xl bg-linear-to-br from-emerald-600 to-teal-700 p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-white/80">Seats used</p>
            <p className="mt-1 flex items-baseline gap-2">
              <AnimatedValue value={t.seats_used.toLocaleString()} className="text-5xl font-bold tracking-tight" />
              <span className="text-lg text-white/80">of {t.seats_funded.toLocaleString()} funded</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-white/80">Utilisation</p>
            <AnimatedValue value={`${t.utilisation_pct}%`} className="text-2xl font-semibold" />
          </div>
        </div>
        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/20">
          <div
            className="h-full rounded-full bg-white transition-all duration-700"
            style={{ width: `${Math.min(Math.max(t.utilisation_pct, t.seats_used > 0 ? 2 : 0), 100)}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-white/75">
          {t.seats_claimed.toLocaleString()} claimed · {t.seats_funded.toLocaleString()} seats funded
          {" "}({naira(t.amount_funded_naira)})
        </p>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tile icon={<UsersIcon />} label="Riders reached" value={t.riders_reached.toLocaleString()} tint="bg-sky-100 text-sky-700" />
        <Tile icon={<HandshakeIcon />} label="Connections made" value={t.connections_made.toLocaleString()} tint="bg-violet-100 text-violet-700" />
        <Tile
          icon={<BanknoteIcon />}
          label="Naira covered"
          value={naira(t.naira_covered)}
          tint="bg-amber-100 text-amber-700"
          className="col-span-2 sm:col-span-1"
        />
      </div>

      <section className="overflow-hidden rounded-2xl border bg-background shadow-sm">
        <div className="flex items-center gap-2 border-b px-4 py-3">
          <ArmchairIcon className="size-4 text-muted-foreground" />
          <h2 className="font-semibold">By event</h2>
        </div>
        {impact.per_event.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">You haven&apos;t sponsored any events yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-2 font-medium">Event</th>
                  <th className="px-2 py-2 text-right font-medium">Funded</th>
                  <th className="px-2 py-2 text-right font-medium">Claimed</th>
                  <th className="px-4 py-2 text-right font-medium">Used</th>
                </tr>
              </thead>
              <tbody>
                {impact.per_event.map((row) => (
                  <tr key={row.event.id} className="border-t">
                    <td className="px-4 py-3 font-medium">{row.event.title}</td>
                    <td className="px-2 py-3 text-right tabular-nums">{row.seats_funded}</td>
                    <td className="px-2 py-3 text-right tabular-nums">{row.seats_claimed}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700">{row.seats_used}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Page>
  );
}

/** Re-mounts on change so the new number fades/zooms in — makes live updates visible on stage. */
function AnimatedValue({ value, className }: { value: string; className?: string }) {
  return (
    <span key={value} className={cn("inline-block tabular-nums animate-in fade-in zoom-in-90 duration-500", className)}>
      {value}
    </span>
  );
}

function Tile({
  icon,
  label,
  value,
  tint,
  className,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tint: string;
  className?: string;
}) {
  return (
    <div className={cn("rounded-2xl border bg-background p-4 shadow-sm", className)}>
      <span className={cn("grid size-9 place-items-center rounded-lg [&_svg]:size-4.5", tint)}>{icon}</span>
      <p className="mt-3 text-sm text-muted-foreground">{label}</p>
      <AnimatedValue value={value} className="mt-0.5 text-3xl font-bold tracking-tight" />
    </div>
  );
}
