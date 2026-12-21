"use client";

import { useMemo, useState } from "react";
import { endpointById, EVENT_TYPES, type DeliveryStatus } from "@/lib/studio-data";
import { useStudio } from "@/components/studio-provider";
import { StatusPill } from "@/components/status-pill";

const FILTERS: { id: "all" | DeliveryStatus; label: string }[] = [
  { id: "all", label: "All" },
  { id: "queued", label: "Queued" },
  { id: "retrying", label: "Retrying" },
  { id: "dead", label: "Dead letter" },
  { id: "delivered", label: "Delivered" },
];

export function Inspector() {
  const { deliveries, endpoints, replay, sendTest } = useStudio();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [selectedId, setSelectedId] = useState(deliveries[0]?.id ?? "");
  const [eventType, setEventType] = useState<string>(EVENT_TYPES[0]);
  const [endpointId, setEndpointId] = useState(endpoints[0]?.id ?? "");

  const visible = useMemo(
    () =>
      filter === "all"
        ? deliveries
        : deliveries.filter((delivery) => delivery.status === filter),
    [deliveries, filter],
  );
  const selected =
    visible.find((delivery) => delivery.id === selectedId) ?? visible[0] ?? null;

  const counts = {
    queued: deliveries.filter((delivery) => delivery.status === "queued").length,
    retrying: deliveries.filter((delivery) => delivery.status === "retrying").length,
    dead: deliveries.filter((delivery) => delivery.status === "dead").length,
    delivered: deliveries.filter((delivery) => delivery.status === "delivered").length,
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Live inspector</h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-mist">
          Outbound deliveries, retry attempts, and dead-letter events. Replay
          sends the event through the current simulator target.
        </p>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Queued" value={counts.queued} />
        <Metric label="Retrying" value={counts.retrying} />
        <Metric label="Dead letter" value={counts.dead} />
        <Metric label="Delivered" value={counts.delivered} />
      </section>

      <form
        className="flex flex-col gap-3 rounded-xl border border-line bg-paper p-4 sm:flex-row sm:items-end"
        onSubmit={async (event) => {
          event.preventDefault();
          const id = await sendTest({ eventType, endpointId });
          setFilter("all");
          setSelectedId(id);
        }}
      >
        <label className="flex flex-1 flex-col gap-1 text-xs text-mist">
          Event
          <select
            value={eventType}
            onChange={(event) => setEventType(event.target.value)}
            className="rounded-md border border-line bg-background px-3 py-2 text-sm text-foreground"
          >
            {EVENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-1 flex-col gap-1 text-xs text-mist">
          Endpoint
          <select
            value={endpointId}
            onChange={(event) => setEndpointId(event.target.value)}
            className="rounded-md border border-line bg-background px-3 py-2 text-sm text-foreground"
          >
            {endpoints.map((endpoint) => (
              <option key={endpoint.id} value={endpoint.id}>
                {endpoint.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="rounded-md bg-amber px-4 py-2 text-sm font-medium text-ink"
        >
          Send test event
        </button>
      </form>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="rounded-xl border border-line bg-paper">
          <div className="flex gap-1 overflow-x-auto border-b border-line px-3 py-2">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded-full px-3 py-1 text-xs ${
                  filter === item.id
                    ? "bg-foreground text-background"
                    : "text-mist hover:text-foreground"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          {visible.length === 0 ? (
            <p className="px-4 py-10 text-sm text-mist">No deliveries in this view.</p>
          ) : (
            <ul>
              {visible.map((delivery) => {
                const endpoint = endpointById(endpoints, delivery.endpointId);
                const active = selected?.id === delivery.id;
                return (
                  <li key={delivery.id} className="border-b border-line last:border-b-0">
                    <button
                      type="button"
                      onClick={() => setSelectedId(delivery.id)}
                      className={`flex w-full flex-col gap-2 px-4 py-3 text-left sm:flex-row sm:items-center sm:justify-between ${
                        active ? "bg-paper-2" : "hover:bg-paper-2/60"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block font-mono text-sm">{delivery.id}</span>
                        <span className="mt-0.5 block truncate text-xs text-mist">
                          {delivery.eventType} · {endpoint?.name ?? delivery.endpointId}
                        </span>
                      </span>
                      <span className="flex items-center gap-3">
                        <span className="font-mono text-xs text-mist">
                          {delivery.attempt}/{delivery.maxAttempts}
                          {delivery.latencyMs != null ? ` · ${delivery.latencyMs}ms` : ""}
                        </span>
                        <StatusPill status={delivery.status} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="rounded-xl border border-line bg-paper p-4">
          {selected ? (
            <DeliveryDetail
              delivery={selected}
              endpointName={
                endpointById(endpoints, selected.endpointId)?.name ?? selected.endpointId
              }
              onReplay={() => void replay(selected.id)}
            />
          ) : (
            <p className="text-sm text-mist">Select a delivery.</p>
          )}
        </aside>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-line bg-paper px-4 py-3">
      <p className="text-xs text-mist">{label}</p>
      <p className="mt-1 font-mono text-2xl">{value}</p>
    </div>
  );
}

function DeliveryDetail({
  delivery,
  endpointName,
  onReplay,
}: {
  delivery: {
    id: string;
    eventType: string;
    status: DeliveryStatus;
    attempt: number;
    maxAttempts: number;
    signature: string;
    payload: Record<string, string | number>;
    timeline: { label: string; httpStatus: number | null }[];
  };
  endpointName: string;
  onReplay: () => void;
}) {
  const canReplay = delivery.status === "dead" || delivery.status === "retrying";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-sm">{delivery.id}</p>
          <p className="mt-1 text-xs text-mist">
            {delivery.eventType} → {endpointName}
          </p>
        </div>
        <StatusPill status={delivery.status} />
      </div>
      <dl className="grid grid-cols-2 gap-3 text-xs">
        <div>
          <dt className="text-mist">Attempt</dt>
          <dd className="mt-1 font-mono">
            {delivery.attempt}/{delivery.maxAttempts}
          </dd>
        </div>
        <div>
          <dt className="text-mist">Signature</dt>
          <dd className="mt-1 truncate font-mono">{delivery.signature}</dd>
        </div>
      </dl>
      <pre className="overflow-x-auto rounded-md bg-background p-3 font-mono text-xs leading-5 text-foreground">
        {JSON.stringify(delivery.payload, null, 2)}
      </pre>
      <ol className="flex flex-col gap-2 border-l border-line pl-3">
        {delivery.timeline.map((entry, index) => (
          <li key={`${entry.label}-${index}`} className="text-xs leading-5">
            <span>{entry.label}</span>
            {entry.httpStatus != null ? (
              <span className="ml-2 font-mono text-mist">{entry.httpStatus}</span>
            ) : null}
          </li>
        ))}
      </ol>
      <button
        type="button"
        disabled={!canReplay}
        onClick={onReplay}
        className="rounded-md border border-line px-3 py-2 text-sm disabled:cursor-not-allowed disabled:text-mist"
      >
        Replay
      </button>
    </div>
  );
}
