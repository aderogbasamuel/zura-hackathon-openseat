"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Page } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const DEMO = [
  { label: "Tolu", sub: "Student rider", email: "tolu@openseat.test" },
  { label: "Kemi", sub: "Driver", email: "kemi@openseat.test" },
  { label: "Sponsor", sub: "Fintech CSR", email: "sponsor@openseat.test" },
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
      toast.success(`Welcome, ${user.name.split(" ")[0]}`);
      router.push(user.role === "sponsor" ? "/dashboard" : "/events");
    } catch (err) {
      toast.error(errorMessage(err));
      setBusy(null);
    }
  }

  return (
    <Page className="max-w-md">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Log in</CardTitle>
          <CardDescription>Demo accounts — one click.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-3 gap-2">
            {DEMO.map((d) => (
              <Button
                key={d.email}
                variant="outline"
                className="h-auto flex-col gap-0 py-2.5"
                disabled={busy !== null}
                onClick={() => doLogin(d.email, "demo1234", d.email)}
              >
                <span className="font-semibold">{busy === d.email ? "…" : `Log in as ${d.label}`}</span>
                <span className="text-xs font-normal text-muted-foreground">{d.sub}</span>
              </Button>
            ))}
          </div>
          <form
            className="space-y-3 border-t pt-5"
            onSubmit={(e) => {
              e.preventDefault();
              doLogin(email, password, "form");
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <Button type="submit" className="h-9 w-full" disabled={busy !== null}>
              {busy === "form" ? "Logging in…" : "Log in"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </Page>
  );
}
