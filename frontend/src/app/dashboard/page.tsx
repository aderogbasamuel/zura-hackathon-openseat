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
  if (!isSponsor) return <Page><EmptyState title="The impact dashboard is for sponsors.">Riders and drivers can find their trips under My rides.</EmptyState></Page>;
  if (error && !impact) return <Page><EmptyState title="We couldn't load your impact">{error}</EmptyState></Page>;
  if (!impact) return <Page><Loading /></Page>;

  const t = impact.totals;
  const metrics = [
    { label: "Seats funded", value: t.seats_funded.toLocaleString() },
    { label: "Riders reached", value: t.riders_reached.toLocaleString() },
    { label: "Naira covered", value: naira(t.naira_covered) },
    { label: "Connections made", value: t.connections_made.toLocaleString() },
  ];

  return (
    <Page className="space-y-6">
      <div>
        <p className="font-bold text-road">{user.name}</p>
        <h1 className="mt-1 text-[40px] sm:text-[64px]">Your impact</h1>
        <p className="mt-2 flex items-center gap-2 text-sm text-tarmac">
          <span aria-hidden className="size-2.5 rounded-full bg-go" /> Live. Updates every 5 seconds.
        </p>
      </div>

      {/* Headline numbers: the card that matters gets the 2px black border */}
      <section className="rounded-[16px] border-2 border-road p-5 sm:p-6" aria-label="Impact totals">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div>
            <p className="type-display text-[64px] tabular-nums">{t.seats_used.toLocaleString()}</p>
            <p className="mt-1 text-tarmac">seats used: a sponsored rider reached the event</p>
          </div>
          <div className="w-full sm:w-64">
            <div className="flex items-baseline justify-between">
              <span className="text-tarmac">Utilisation</span>
              <span className="type-heading text-[20px] tabular-nums">{t.utilisation_pct}%</span>
            </div>
            <div
              className="mt-2 h-3 overflow-hidden rounded-full bg-concrete"
              role="progressbar"
              aria-label="Utilisation"
              aria-valuenow={t.utilisation_pct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-go"
                style={{ width: `${Math.min(Math.max(t.utilisation_pct, t.seats_used > 0 ? 2 : 0), 100)}%` }}
              />
            </div>
            <p className="mt-1 text-sm text-tarmac">
              {t.seats_claimed.toLocaleString()} claimed of {t.seats_funded.toLocaleString()} funded
            </p>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 border-t-2 border-road pt-5 sm:grid-cols-4">
          {metrics.map((m) => (
            <div key={m.label} className="flex flex-col-reverse">
              <dt className="mt-1 text-sm text-tarmac">{m.label}</dt>
              <dd className="type-display text-[28px] tabular-nums sm:text-[40px]">{m.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="rounded-[16px] bg-concrete p-5">
        <h2 className="text-[28px]">By event</h2>
        {impact.per_event.length === 0 ? (
          <p className="mt-2 text-tarmac">You haven&apos;t funded any seats yet. Open an event and choose Sponsor seats.</p>
        ) : (
          <div className="-mx-5 mt-3 overflow-x-auto px-5">
            <table className="w-full min-w-[22rem]">
              <thead className="text-left text-sm text-road">
                <tr>
                  <th className="py-2 pr-2 font-bold">Event</th>
                  <th className="px-2 py-2 text-right font-bold">Funded</th>
                  <th className="px-2 py-2 text-right font-bold">Claimed</th>
                  <th className="py-2 pl-2 text-right font-bold">Used</th>
                </tr>
              </thead>
              <tbody>
                {impact.per_event.map((row) => (
                  <tr key={row.event.id} className="border-t border-road/20">
                    <td className="py-3 pr-2 font-bold text-road">{row.event.title}</td>
                    <td className="px-2 py-3 text-right tabular-nums">{row.seats_funded}</td>
                    <td className="px-2 py-3 text-right tabular-nums">{row.seats_claimed}</td>
                    <td className="py-3 pl-2 text-right font-bold tabular-nums text-road">{row.seats_used}</td>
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
