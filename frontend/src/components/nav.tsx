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
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <nav className="mx-auto flex max-w-3xl items-center gap-1 px-4 py-2.5">
        <Link href="/" className="mr-2 flex items-center gap-1.5 font-semibold tracking-tight">
          <span className="grid size-6 place-items-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
            O
          </span>
          <span className="hidden sm:inline">OpenSeat</span>
        </Link>
        {links
          .filter((l) => l.show)
          .map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "rounded-md px-2 py-1 text-sm text-muted-foreground hover:text-foreground",
                pathname.startsWith(l.href) && "bg-muted font-medium text-foreground",
              )}
            >
              {l.label}
            </Link>
          ))}
        <div className="ml-auto flex items-center gap-2">
          {loading ? null : user ? (
            <>
              <span className="hidden text-sm text-muted-foreground sm:inline">
                {user.name.split(" ")[0]}
              </span>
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
