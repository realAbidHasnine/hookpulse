import type { CircuitState, DeliveryStatus } from "@/lib/studio-data";

const deliveryTone: Record<DeliveryStatus, string> = {
  delivered: "bg-foam/15 text-foam",
  retrying: "bg-amber/15 text-amber",
  dead: "bg-heat/15 text-heat",
  queued: "bg-foreground/10 text-mist",
};

const circuitTone: Record<CircuitState, string> = {
  closed: "bg-foam/15 text-foam",
  "half-open": "bg-amber/15 text-amber",
  open: "bg-heat/15 text-heat",
};

export function StatusPill({ status }: { status: DeliveryStatus }) {
  const label =
    status === "dead" ? "dead letter" : status === "queued" ? "queued" : status;
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${deliveryTone[status]}`}
    >
      {label}
    </span>
  );
}

export function CircuitPill({ state }: { state: CircuitState }) {
  const label = state === "half-open" ? "half-open" : state;
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${circuitTone[state]}`}
    >
      {label}
    </span>
  );
}
