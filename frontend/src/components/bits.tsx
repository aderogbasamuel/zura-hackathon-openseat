"use client";

import Link from "next/link";
import { BadgeCheckIcon, Loader2Icon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ProfileCard } from "@/lib/api";
import { STATUS_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Page({ children, className }: { children: React.ReactNode; className?: string }) {
  return <main className={cn("mx-auto w-full max-w-3xl flex-1 px-4 py-6", className)}>{children}</main>;
}

export function Loading() {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
      <Loader2Icon className="size-4 animate-spin" /> Loading…
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed px-4 py-10 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

export function LoginPrompt({ message = "Log in to continue." }: { message?: string }) {
  return (
    <EmptyState title={message}>
      <Button className="mt-3" nativeButton={false} render={<Link href="/login" />}>
        Log in
      </Button>
    </EmptyState>
  );
}

const STATUS_STYLE: Record<string, string> = {
  scheduled: "bg-sky-100 text-sky-800",
  in_progress: "bg-amber-100 text-amber-800",
  completed: "bg-emerald-100 text-emerald-800",
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium", STATUS_STYLE[status])}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function VerifiedBadge() {
  return (
    <Badge variant="secondary" className="gap-1 bg-emerald-50 text-emerald-700">
      <BadgeCheckIcon className="size-3" /> Verified
    </Badge>
  );
}

export function Person({ person, label }: { person: ProfileCard; label?: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 font-semibold text-primary">
        {person.name.charAt(0)}
      </div>
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium">{person.name}</span>
          {person.verified && <VerifiedBadge />}
          {label && <span className="text-xs text-muted-foreground">· {label}</span>}
        </div>
        {person.occupation && <p className="text-sm text-muted-foreground">{person.occupation}</p>}
        {person.mentor_tag && (
          <p className="text-sm text-violet-700">💬 {person.mentor_tag}</p>
        )}
      </div>
    </div>
  );
}
