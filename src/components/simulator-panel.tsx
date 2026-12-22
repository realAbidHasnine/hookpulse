"use client";

import { useState } from "react";
import {
  SIMULATOR_MODES,
  modeResponse,
  type SimulatorMode,
} from "@/lib/studio-data";
import { useStudio } from "@/components/studio-provider";

const MODE_ACCENT: Record<SimulatorMode, { border: string; text: string }> = {
  healthy: { border: "border-foam", text: "text-foam" },
  flaky: { border: "border-amber", text: "text-amber" },
  down: { border: "border-heat", text: "text-heat" },
};

function statusTone(httpStatus: number): string {
  if (httpStatus >= 200 && httpStatus < 300) return "text-foam";
  if (httpStatus === 503) return "text-amber";
  return "text-heat";
}

export function SimulatorPanel() {
  const { mode, setMode, probes, fireProbe } = useStudio();
  const [updatingMode, setUpdatingMode] = useState(false);
  const [probing, setProbing] = useState(false);

  const latestProbe = probes[0]?.mode === mode ? probes[0] : null;
  const displayed = latestProbe
    ? { httpStatus: latestProbe.httpStatus, body: latestProbe.body }
    : modeResponse(mode);

  async function handleSelectMode(next: SimulatorMode) {
    if (updatingMode || next === mode) return;
    setUpdatingMode(true);
    try {
      await setMode(next);
    } finally {
      setUpdatingMode(false);
    }
  }

  async function handleFireProbe() {
    if (probing || updatingMode) return;
    setProbing(true);
    try {
      await fireProbe();
    } finally {
      setProbing(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Target simulator</h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-mist">
          Point a test delivery at a healthy, flaky, or down endpoint. The inspector uses
          this mode when you send or replay an event.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {SIMULATOR_MODES.map((item) => {
          const active = item.id === mode;
          const accent = MODE_ACCENT[item.id];
          return (
            <button
              key={item.id}
              type="button"
              disabled={updatingMode}
              onClick={() => void handleSelectMode(item.id)}
              aria-pressed={active}
              className={`rounded-xl border p-4 text-left transition disabled:opacity-60 ${
                active
                  ? `${accent.border} bg-paper`
                  : "border-line bg-paper/60 hover:border-mist"
              }`}
            >
              <span className={`font-mono text-xs ${accent.text}`}>{item.code}</span>
              <span className="mt-2 block text-base font-medium">{item.title}</span>
              <span className="mt-1 block text-sm leading-6 text-mist">
                {item.detail}
              </span>
            </button>
          );
        })}
      </div>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0 rounded-xl border border-line bg-paper p-4">
          <p className="text-xs text-mist">Mock target</p>
          <p className="mt-2 font-mono text-sm">/api/v1/simulator/target</p>
          <div className="mt-4 flex items-center justify-between gap-2">
            <p className="text-xs text-mist">
              {latestProbe ? "Latest probe response" : "Expected response"}
            </p>
            {latestProbe ? (
              <span className="font-mono text-xs text-mist">
                {latestProbe.mode} · {latestProbe.id}
              </span>
            ) : null}
          </div>
          <pre className="mt-2 overflow-x-auto rounded-md border border-line bg-background p-3 font-mono text-xs leading-5">
            <span className={statusTone(displayed.httpStatus)}>
              {`HTTP ${displayed.httpStatus}`}
            </span>
            {`\n${displayed.body}`}
          </pre>
          <button
            type="button"
            disabled={probing || updatingMode}
            onClick={() => void handleFireProbe()}
            className="mt-4 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-ink transition hover:bg-foreground/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {probing ? "Probing…" : "Fire probe"}
          </button>
        </div>
        <div className="min-w-0 rounded-xl border border-line bg-paper p-4">
          <h2 className="text-sm font-medium">Probe log</h2>
          {probes.length === 0 ? (
            <p className="mt-3 text-sm text-mist">No probes yet.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {probes.map((probe) => (
                <li
                  key={probe.id}
                  className="flex items-center justify-between gap-2 font-mono text-xs text-mist"
                >
                  <span className={statusTone(probe.httpStatus)}>{probe.httpStatus}</span>
                  <span>{probe.mode}</span>
                  <span className="truncate">{probe.id}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
