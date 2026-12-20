"use client";

import { useState } from "react";
import { LockIcon } from "lucide-react";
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
    <div className="overflow-hidden rounded-[16px] border-2 border-road">
      <div className="flex items-center justify-between bg-road px-4 py-3 text-white">
        <span className="font-bold font-stretch-110%">Paystack (demo)</span>
        <span className="text-sm">OpenSeat</span>
      </div>
      <div className="space-y-4 p-4">
        <div>
          <p className="text-sm text-tarmac">{description}</p>
          <p className="type-display text-[40px]">{naira(amount)}</p>
        </div>
        <p className="rounded-[10px] bg-concrete px-3 py-2.5 text-tarmac">Card ending 4081 · expires 12/29</p>
        <Button className="w-full" disabled={paying} onClick={pay}>
          <LockIcon aria-hidden />
          {paying ? "Processing payment…" : `Pay ${naira(amount)}`}
        </Button>
        <Button variant="ghost" className="w-full" disabled={paying} onClick={onCancel}>
          Cancel
        </Button>
        <p className="text-center text-sm text-tarmac">Mock payment. No money moves.</p>
      </div>
    </div>
  );
}
