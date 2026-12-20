"use client";

import Link from "next/link";
import { BadgeCheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProfileCard } from "@/lib/api";
import { STATUS_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Page({ children, className }: { children: React.ReactNode; className?: string }) {
  return <main className={cn("mx-auto w-full max-w-3xl flex-1 px-4 py-6", className)}>{children}</main>;
}

export function Loading() {
  return <p className="py-16 text-center text-tarmac">Loading…</p>;
}

/** Plain surface on concrete, no border. Tells people what to do next. */
export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-[16px] bg-concrete px-5 py-8 text-center">
      <h3 className="text-[20px]">{title}</h3>
      {children && <div className="mx-auto mt-1 max-w-[60ch] text-tarmac">{children}</div>}
    </div>
  );
}

export function LoginPrompt({ message = "Log in to continue." }: { message?: string }) {
  return (
    <EmptyState title={message}>
      <Button className="mt-4" nativeButton={false} render={<Link href="/login" />}>
        Log in
      </Button>
    </EmptyState>
  );
}

const STATUS_STYLE: Record<string, string> = {
  scheduled: "bg-concrete",
  in_progress: "bg-danfo",
  completed: "bg-go",
};

/** scheduled = concrete, in progress = danfo, completed = go. Black text passes AA on all three. */
export function StatusPill({ status }: { status: string }) {
  return (
    <span className={cn("inline-flex h-8 items-center rounded-full px-3 text-sm font-bold text-road font-stretch-110%", STATUS_STYLE[status])}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function VerifiedBadge() {
  return (
    <span className="inline-flex h-7 items-center gap-1 rounded-full bg-concrete px-2.5 text-sm font-bold text-road">
      <BadgeCheckIcon className="size-4" aria-hidden /> Verified
    </span>
  );
}

/** A pill for sponsored / positive states: go fill, black text (AA at 14px). */
export function GoPill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-7 items-center rounded-full bg-go px-3 text-sm font-bold text-road font-stretch-110%">
      {children}
    </span>
  );
}

export function MentorTag({ tag }: { tag: string }) {
  return <p className="text-tarmac">&ldquo;{tag}&rdquo;</p>;
}

export function Person({
  person,
  label,
  showMentorTag = true,
}: {
  person: ProfileCard;
  label?: string;
  showMentorTag?: boolean;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="grid size-11 shrink-0 place-items-center rounded-full bg-road text-lg font-bold text-white font-stretch-110%">
        {person.name.charAt(0)}
      </div>
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="text-base">{person.name}</h3>
          {person.verified && <VerifiedBadge />}
          {label && <span className="text-sm text-tarmac">{label}</span>}
        </div>
        {person.occupation && <p className="text-sm text-tarmac">{person.occupation}</p>}
        {showMentorTag && person.mentor_tag && <MentorTag tag={person.mentor_tag} />}
      </div>
    </div>
  );
}
