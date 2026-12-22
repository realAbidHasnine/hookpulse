"use client";

import { Suspense, useState, type FormEvent, type ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { StudioProvider } from "@/components/studio-provider";

type Mode = "sign-in" | "sign-up";

export function AuthGate({ children }: { children: ReactNode }) {
  const { status, configured, signIn, signUp } = useAuth();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (status === "authenticated") {
    return (
      <StudioProvider>
        <Suspense fallback={<div className="min-h-dvh" />}>
          <AppShell>{children}</AppShell>
        </Suspense>
      </StudioProvider>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!configured) {
      setError(
        "Amplify Gen 3 backend environment variables are missing. Start locally with 'aws amplifygen3 local run' or deploy with Amplify Gen 3.",
      );
      return;
    }
    setError(null);
    setNotice(null);
    setSubmitting(true);

    try {
      const result =
        mode === "sign-in"
          ? await signIn({ email, password })
          : await signUp({ name, email, password });

      if (result.error) {
        setError(result.error);
      } else if (result.notice) {
        setNotice(result.notice);
        setMode("sign-in");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 md:px-6">
        <div className="flex shrink-0 items-center gap-3">
          <span className="relative grid h-8 w-8 place-items-center" aria-hidden>
            <span className="absolute inset-0 rounded-full border border-foreground/40" />
            <span className="h-2.5 w-2.5 rounded-full bg-foreground" />
          </span>
          <span className="text-sm font-semibold tracking-[0.18em]">HOOKPULSE</span>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-full border border-line px-2.5 py-1 font-mono text-xs text-mist">
          amplify gen 3 auth
        </span>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-line bg-paper p-6 md:p-8">
          {status === "loading" ? (
            <div className="py-10 text-center">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-mist">
                Checking sign-in…
              </p>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-mist">
                  Webhook Studio
                </p>
                <h1 className="mt-2 text-2xl font-semibold tracking-tight">
                  {mode === "sign-in" ? "Sign in to HookPulse" : "Create your account"}
                </h1>
                <p className="mt-1 text-sm text-mist">
                  {mode === "sign-in"
                    ? "Inspect deliveries, circuit breakers, and replay queues scoped to your account."
                    : "Start with pre-configured webhook endpoints isolated to your workspace."}
                </p>
              </div>

              {!configured ? (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-amber/40 bg-amber/10 px-3.5 py-2.5 text-xs leading-5 text-amber"
                >
                  Backend not connected. Run{" "}
                  <code className="font-mono">aws amplifygen3 local run</code> locally or
                  deploy with Amplify Gen 3 so{" "}
                  <code className="font-mono">AMPLIFY_BACKEND_URL</code> is injected.
                </div>
              ) : null}

              <div className="mb-6 grid grid-cols-2 gap-1 rounded-lg border border-line bg-background p-1 text-xs">
                <button
                  type="button"
                  onClick={() => switchMode("sign-in")}
                  className={`rounded-md px-3 py-2 font-medium transition ${
                    mode === "sign-in"
                      ? "bg-paper-2 text-foreground"
                      : "text-mist hover:text-foreground"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("sign-up")}
                  className={`rounded-md px-3 py-2 font-medium transition ${
                    mode === "sign-up"
                      ? "bg-paper-2 text-foreground"
                      : "text-mist hover:text-foreground"
                  }`}
                >
                  Create account
                </button>
              </div>

              {error ? (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-heat/40 bg-heat/10 px-3.5 py-2.5 text-sm text-heat"
                >
                  {error}
                </div>
              ) : null}

              {notice ? (
                <div
                  role="status"
                  className="mb-4 rounded-lg border border-foam/30 bg-foam/10 px-3.5 py-2.5 text-sm text-foam"
                >
                  {notice}
                </div>
              ) : null}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === "sign-up" ? (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="mb-1.5 block text-xs font-medium text-mist"
                    >
                      Name
                    </label>
                    <input
                      id="auth-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ada Lovelace"
                      className="w-full rounded-md border border-line bg-background px-3 py-2 text-sm text-foreground placeholder:text-mist/50 focus:border-foreground/60 focus:outline-none"
                    />
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-1.5 block text-xs font-medium text-mist"
                  >
                    Email
                  </label>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-md border border-line bg-background px-3 py-2 text-sm text-foreground placeholder:text-mist/50 focus:border-foreground/60 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="mb-1.5 block text-xs font-medium text-mist"
                  >
                    Password
                  </label>
                  <input
                    id="auth-password"
                    name="password"
                    type="password"
                    autoComplete={
                      mode === "sign-in" ? "current-password" : "new-password"
                    }
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-md border border-line bg-background px-3 py-2 text-sm text-foreground placeholder:text-mist/50 focus:border-foreground/60 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || !configured}
                  className="w-full rounded-md bg-foreground px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-foreground/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting
                    ? mode === "sign-in"
                      ? "Signing in…"
                      : "Creating account…"
                    : mode === "sign-in"
                      ? "Sign in"
                      : "Create account"}
                </button>
              </form>
            </>
          )}
        </div>
      </main>

      <footer className="border-t border-line px-4 py-3 text-xs leading-5 text-mist md:px-6">
        Backed by AWS Amplify Gen 3. Email and password authentication with per-user
        Postgres isolation.
      </footer>
    </div>
  );
}
