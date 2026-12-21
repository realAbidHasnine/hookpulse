"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SIMULATOR_MODES } from "@/lib/studio-data";
import { useAuth } from "@/components/auth-provider";
import { useStudio } from "@/components/studio-provider";

const NAV = [
  { href: "/", label: "Inspector" },
  { href: "/endpoints", label: "Endpoints" },
  { href: "/simulator", label: "Simulator" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { mode } = useStudio();
  const { user, signOut } = useAuth();
  const target = SIMULATOR_MODES.find((item) => item.id === mode);

  return (
    <div className="min-h-full flex flex-col">
      <header className="flex items-center justify-between gap-4 border-b border-line px-4 py-3 md:px-6">
        <Link href="/" className="flex items-center gap-3">
          <span className="relative grid h-8 w-8 place-items-center" aria-hidden>
            <span className="absolute inset-0 rounded-full border border-amber/50" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber" />
          </span>
          <span className="text-sm font-semibold tracking-[0.18em]">HOOKPULSE</span>
        </Link>
        <div className="flex items-center gap-2 text-xs">
          <Link
            href="/simulator"
            className="rounded-full border border-line px-2.5 py-1 font-mono text-amber"
          >
            target {target?.code}
          </Link>
          {user?.email ? (
            <span className="hidden rounded-full border border-line px-2.5 py-1 text-mist sm:inline">
              {user.email}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => void signOut()}
            className="rounded-full border border-line px-2.5 py-1 text-foreground transition hover:bg-paper-2"
          >
            Sign out
          </button>
        </div>
      </header>
      <div className="flex flex-1 flex-col md:flex-row">
        <nav className="flex gap-1 overflow-x-auto border-b border-line px-3 py-2 md:w-52 md:flex-col md:gap-1 md:border-b-0 md:border-r md:px-3 md:py-5">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-md px-3 py-2 text-sm ${
                  active
                    ? "bg-paper-2 text-foreground"
                    : "text-mist hover:bg-paper hover:text-foreground"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
      <footer className="border-t border-line px-4 py-3 text-xs leading-5 text-mist md:px-6">
        Backed by AWS Amplify Gen 3. Deliveries persist to Postgres and dispatch through the gateway API.
      </footer>
    </div>
  );
}
