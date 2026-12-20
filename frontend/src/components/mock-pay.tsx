"use client";

import { useState } from "react";
import { Loader2Icon, LockIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { naira } from "@/lib/format";

/** Paystack-style mock checkout. No payment API: succeeds after ~1 s, then calls onPaid. */
export function MockPay({
  amount,
  description,
  onPaid,
  onCancel,
}: {
  amount: number;
  description: string;
  onPaid: () => Promise<void>;
  onCancel: () => void;
}) {
  const [paying, setPaying] = useState(false);

  async function pay() {
    setPaying(true);
    await new Promise((r) => setTimeout(r, 1000));
    try {
      await onPaid();
    } finally {
      setPaying(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border">
      <div className="flex items-center justify-between bg-[#0b2a4a] px-4 py-3 text-white">
        <span className="text-sm font-semibold">paystack <span className="opacity-60">(demo)</span></span>
        <span className="text-xs opacity-80">OpenSeat</span>
      </div>
      <div className="space-y-4 p-4">
        <div>
          <p className="text-sm text-muted-foreground">{description}</p>
          <p className="text-3xl font-bold tracking-tight">{naira(amount)}</p>
        </div>
        <div className="rounded-lg bg-muted px-3 py-2 font-mono text-sm text-muted-foreground">
          •••• •••• •••• 4081 &nbsp; 12/29
        </div>
        <Button className="h-10 w-full bg-[#09a5db] text-white hover:bg-[#0894c4]" disabled={paying} onClick={pay}>
          {paying ? <Loader2Icon className="animate-spin" /> : <LockIcon />}
          {paying ? "Processing…" : `Pay ${naira(amount)}`}
        </Button>
        <Button variant="ghost" className="w-full" disabled={paying} onClick={onCancel}>
          Cancel
        </Button>
        <p className="text-center text-xs text-muted-foreground">Mock payment — no money moves.</p>
      </div>
    </div>
  );
}
