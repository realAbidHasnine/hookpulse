"use client";

import { useStudio } from "@/components/studio-provider";
import { CircuitPill } from "@/components/status-pill";

export function EndpointsBoard() {
  const { endpoints, deliveries, resetCircuit } = useStudio();

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Endpoints</h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-mist">
          Each destination has its own circuit. An open circuit holds new
          deliveries instead of calling a target that is already failing.
        </p>
      </div>
      <ul className="grid gap-4 lg:grid-cols-3">
        {endpoints.map((endpoint) => {
          const related = deliveries.filter(
            (delivery) => delivery.endpointId === endpoint.id,
          );
          const failing = related.filter(
            (delivery) => delivery.status === "dead" || delivery.status === "retrying",
          ).length;
          return (
            <li
              key={endpoint.id}
              className="flex flex-col gap-4 rounded-xl border border-line bg-paper p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-medium">{endpoint.name}</h2>
                  <p className="mt-1 break-all font-mono text-xs leading-5 text-mist">
                    {endpoint.url}
                  </p>
                </div>
                <CircuitPill state={endpoint.circuit} />
              </div>
              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-mist">Failures in window</dt>
                  <dd className="mt-1 font-mono text-lg">
                    {endpoint.failures}
                    <span className="text-sm text-mist">/{endpoint.threshold}</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-mist">Open deliveries</dt>
                  <dd className="mt-1 font-mono text-lg">{failing}</dd>
                </div>
              </dl>
              <button
                type="button"
                disabled={endpoint.circuit === "closed"}
                onClick={() => void resetCircuit(endpoint.id)}
                className="mt-auto rounded-md border border-line px-3 py-2 text-sm disabled:cursor-not-allowed disabled:text-mist"
              >
                Close circuit
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
