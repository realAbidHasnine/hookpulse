import type { CircuitState, DeliveryStatus } from "@/lib/studio-data";

const deliveryTone: Record<DeliveryStatus, string> = {
  delivered: "border border-foam/30 bg-foam/15 text-foam",
  retrying: "border border-amber/30 bg-amber/15 text-amber",
  dead: "border border-heat/30 bg-heat/15 text-heat",
  queued: "border border-line bg-foreground/10 text-mist",
};

const circuitTone: Record<CircuitState, string> = {
  closed: "border border-foam/30 bg-foam/15 text-foam",
  "half-open": "border border-amber/30 bg-amber/15 text-amber",
  open: "border border-heat/30 bg-heat/15 text-heat",
};

export function StatusPill({ status }: { status: DeliveryStatus }) {
  const label =
    status === "dead" ? "dead letter" : status === "queued" ? "queued" : status;
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${deliveryTone[status]}`}
    >
      {label}
    </span>
  );
}

export function CircuitPill({ state }: { state: CircuitState }) {
  const label = state === "half-open" ? "half-open" : state;
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${circuitTone[state]}`}
    >
      {label}
    </span>
  );
}
