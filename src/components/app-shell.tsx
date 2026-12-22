"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SIMULATOR_MODES, type SimulatorMode } from "@/lib/studio-data";
import { useAuth } from "@/components/auth-provider";
import { useStudio } from "@/components/studio-provider";

const NAV = [
  { href: "/", label: "Inspector" },
  { href: "/endpoints", label: "Endpoints" },
  { href: "/simulator", label: "Simulator" },
];

const MODE_BADGE: Record<SimulatorMode, string> = {
  healthy: "border-foam/40 bg-foam/10 text-foam",
  flaky: "border-amber/40 bg-amber/10 text-amber",
  down: "border-heat/40 bg-heat/10 text-heat",
};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { mode, loading, error, clearError, reload } = useStudio();
  const { user, signOut } = useAuth();
  const target = SIMULATOR_MODES.find((item) => item.id === mode);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 md:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-3">
          <span className="relative grid h-8 w-8 place-items-center" aria-hidden>
            <span className="absolute inset-0 rounded-full border border-foreground/40" />
            <span className="h-2.5 w-2.5 rounded-full bg-foreground" />
          </span>
          <span className="text-sm font-semibold tracking-[0.18em]">HOOKPULSE</span>
        </Link>
        <div className="flex min-w-0 items-center gap-2 text-xs">
          <Link
            href="/simulator"
            className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono transition hover:opacity-90 ${MODE_BADGE[mode]}`}
          >
            target {target?.code}
          </Link>
          {user?.email ? (
            <span
              title={user.email}
              className="hidden max-w-48 truncate rounded-full border border-line px-2.5 py-1 text-mist sm:inline-block"
            >
              {user.email}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => void signOut()}
            className="shrink-0 whitespace-nowrap rounded-full border border-line px-2.5 py-1 text-foreground transition hover:bg-paper-2"
          >
            Sign out
          </button>
        </div>
      </header>
      <div className="flex flex-1 flex-col md:flex-row">
        <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-line px-3 py-2 md:w-52 md:flex-col md:gap-1 md:border-b-0 md:border-r md:px-3 md:py-5">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`whitespace-nowrap rounded-md px-3 py-2 text-sm transition ${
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
        <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
          {error ? (
            <div
              role="alert"
              className="mx-auto mb-5 flex max-w-6xl flex-wrap items-center justify-between gap-3 rounded-lg border border-heat/40 bg-heat/10 px-4 py-2.5 text-sm text-heat"
            >
              <span>{error}</span>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => void reload()}
                  className="rounded border border-heat/40 px-2.5 py-1 text-heat transition hover:bg-heat/15"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={clearError}
                  className="rounded border border-line px-2.5 py-1 text-mist transition hover:text-foreground"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ) : null}
          {loading ? (
            <div className="mx-auto flex max-w-6xl items-center justify-center py-20">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-mist">
                Loading studio…
              </p>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
      <footer className="border-t border-line px-4 py-3 text-xs leading-5 text-mist md:px-6">
        Backed by AWS Amplify Gen 3. Deliveries persist to Postgres and dispatch through
        the gateway API.
      </footer>
    </div>
  );
}
