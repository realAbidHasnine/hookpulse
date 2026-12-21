"use client";

import { SIMULATOR_MODES, modeResponse } from "@/lib/studio-data";
import { useStudio } from "@/components/studio-provider";

export function SimulatorPanel() {
  const { mode, setMode, probes, fireProbe } = useStudio();
  const current = modeResponse(mode);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Target simulator</h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-mist">
          Point a test delivery at a healthy, flaky, or down endpoint. The
          inspector uses this mode when you send or replay an event.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {SIMULATOR_MODES.map((item) => {
          const active = item.id === mode;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              aria-pressed={active}
              className={`rounded-xl border p-4 text-left ${
                active
                  ? "border-amber bg-paper"
                  : "border-line bg-paper/60 hover:border-mist"
              }`}
            >
              <span className="font-mono text-xs text-amber">{item.code}</span>
              <span className="mt-2 block text-base font-medium">{item.title}</span>
              <span className="mt-1 block text-sm leading-6 text-mist">{item.detail}</span>
            </button>
          );
        })}
      </div>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="rounded-xl border border-line bg-paper p-4">
          <p className="text-xs text-mist">Mock target</p>
          <p className="mt-2 font-mono text-sm">/api/v1/simulator/target</p>
          <p className="mt-4 text-xs text-mist">Latest response</p>
          <pre className="mt-2 overflow-x-auto rounded-md bg-background p-3 font-mono text-xs leading-5">
            {`HTTP ${current.httpStatus}\n${current.body}`}
          </pre>
          <button
            type="button"
            onClick={() => void fireProbe()}
            className="mt-4 rounded-md bg-amber px-4 py-2 text-sm font-medium text-ink"
          >
            Fire probe
          </button>
        </div>
        <div className="rounded-xl border border-line bg-paper p-4">
          <h2 className="text-sm font-medium">Probe log</h2>
          {probes.length === 0 ? (
            <p className="mt-3 text-sm text-mist">No probes yet.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {probes.map((probe) => (
                <li key={probe.id} className="font-mono text-xs text-mist">
                  <span className="text-foreground">{probe.httpStatus}</span>
                  <span className="ml-2">{probe.mode}</span>
                  <span className="ml-2">{probe.id}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
