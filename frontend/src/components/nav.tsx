"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

export function Nav() {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const links = [
    { href: "/events", label: "Events", show: true },
    { href: "/my-rides", label: "My rides", show: !!user && user.role !== "sponsor" },
    { href: "/dashboard", label: "Dashboard", show: user?.role === "sponsor" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b-2 border-road bg-background">
      <nav className="mx-auto flex h-16 max-w-3xl items-center gap-1 px-4">
        <Link href="/" className="mr-2 flex h-11 items-center gap-2 rounded-[10px]" aria-label="OpenSeat home">
          <span aria-hidden className="grid size-7 place-items-center rounded-[6px] border-2 border-road bg-danfo" />
          <span className="type-display hidden text-[20px] sm:inline">OpenSeat</span>
        </Link>
        {links
          .filter((l) => l.show)
          .map((l) => {
            const active = pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center rounded-[10px] px-3 font-bold text-road font-stretch-110%",
                  active ? "bg-danfo" : "hover:bg-concrete",
                )}
              >
                {l.label}
              </Link>
            );
          })}
        <div className="ml-auto flex items-center gap-2">
          {loading ? null : user ? (
            <>
              <span className="hidden text-sm text-tarmac sm:inline">{user.name.split(" ")[0]}</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  logout();
                  router.push("/login");
                }}
              >
                Log out
              </Button>
            </>
          ) : (
            <Button size="sm" nativeButton={false} render={<Link href="/login" />}>
              Log in
            </Button>
          )}
        </div>
      </nav>
    </header>
  );
}
