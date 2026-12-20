"use client";

import { useEffect, useState } from "react";
import { EmptyState, Loading, LoginPrompt, Page } from "@/components/bits";
import { api, errorMessage, type Impact } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { naira } from "@/lib/format";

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
  const tiles = [
    { label: "Seats funded", value: t.seats_funded.toLocaleString() },
    { label: "Seats used", value: t.seats_used.toLocaleString() },
    { label: "Riders reached", value: t.riders_reached.toLocaleString() },
    { label: "Naira covered", value: naira(t.naira_covered) },
    { label: "Connections made", value: t.connections_made.toLocaleString() },
  ];

  return (
    <Page className="space-y-5">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Your impact</h1>
          <p className="text-sm text-muted-foreground">{user.name}</p>
        </div>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="size-2 animate-pulse rounded-full bg-emerald-500" /> Live
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-xl border bg-background p-4">
            <p className="text-sm text-muted-foreground">{tile.label}</p>
            <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight">{tile.value}</p>
          </div>
        ))}
        <div className="rounded-xl border bg-background p-4">
          <p className="text-sm text-muted-foreground">Utilisation</p>
          <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight">{t.utilisation_pct}%</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${Math.min(t.utilisation_pct, 100)}%` }} />
          </div>
        </div>
      </div>

      <section className="overflow-hidden rounded-xl border bg-background">
        <h2 className="border-b px-4 py-3 font-semibold">By event</h2>
        {impact.per_event.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">You haven&apos;t sponsored any events yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground">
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
                    <td className="px-4 py-2">{row.event.title}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{row.seats_funded}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{row.seats_claimed}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{row.seats_used}</td>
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
