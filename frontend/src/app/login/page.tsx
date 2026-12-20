"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Page } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const DEMO = [
  { label: "Tolu", sub: "Student rider", email: "tolu@openseat.test" },
  { label: "Kemi", sub: "Driver", email: "kemi@openseat.test" },
  { label: "Sponsor", sub: "Fintech CSR team", email: "sponsor@openseat.test" },
];

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  async function doLogin(e: string, p: string, key: string) {
    setBusy(key);
    try {
      const user: User = await login(e, p);
      toast.success(`Logged in. Welcome, ${user.name.split(" ")[0]}`);
      router.push(user.role === "sponsor" ? "/dashboard" : "/events");
    } catch (err) {
      toast.error(errorMessage(err));
      setBusy(null);
    }
  }

  return (
    <Page className="max-w-md">
      <h1 className="text-[40px]">Log in</h1>
      <p className="mt-1 text-tarmac">Pick a demo account, or use your email.</p>

      <div className="mt-6 grid gap-2">
        {DEMO.map((d) => (
          <Button
            key={d.email}
            variant="outline"
            className="h-auto min-h-14 justify-between px-4 py-2"
            disabled={busy !== null}
            onClick={() => doLogin(d.email, "demo1234", d.email)}
          >
            <span>{busy === d.email ? "Logging in…" : `Log in as ${d.label}`}</span>
            <span className="text-sm font-normal text-tarmac font-stretch-100%">{d.sub}</span>
          </Button>
        ))}
      </div>

      <form
        className="mt-8 space-y-4 rounded-[16px] bg-concrete p-5"
        onSubmit={(e) => {
          e.preventDefault();
          doLogin(email, password, "form");
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" className="bg-background" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" autoComplete="current-password" className="bg-background" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <Button type="submit" className="w-full" disabled={busy !== null}>
          {busy === "form" ? "Logging in…" : "Log in"}
        </Button>
      </form>
    </Page>
  );
}
