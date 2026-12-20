"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  deliveriesSeed,
  endpointsSeed,
  endpointById,
  modeResponse,
  type Delivery,
  type Endpoint,
  type Probe,
  type SimulatorMode,
} from "@/lib/studio-data";

type StudioContextValue = {
  deliveries: Delivery[];
  endpoints: Endpoint[];
  mode: SimulatorMode;
  probes: Probe[];
  setMode: (mode: SimulatorMode) => void;
  replay: (id: string) => void;
  sendTest: (input: { eventType: string; endpointId: string }) => string;
  fireProbe: () => void;
  resetCircuit: (id: string) => void;
};

const StudioContext = createContext<StudioContextValue | null>(null);

function nextId(prefix: string) {
  const bytes = crypto.getRandomValues(new Uint8Array(3));
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
  return `${prefix}_${hex}`;
}

export function StudioProvider({ children }: { children: ReactNode }) {
  const [deliveries, setDeliveries] = useState<Delivery[]>(deliveriesSeed);
  const [endpoints, setEndpoints] = useState<Endpoint[]>(endpointsSeed);
  const [mode, setMode] = useState<SimulatorMode>("flaky");
  const [probes, setProbes] = useState<Probe[]>([]);
  const modeRef = useRef(mode);
  const endpointsRef = useRef(endpoints);
  const deliveriesRef = useRef(deliveries);
  const timers = useRef<number[]>([]);
  const alive = useRef(true);

  useEffect(() => {
    modeRef.current = mode;
    endpointsRef.current = endpoints;
    deliveriesRef.current = deliveries;
  }, [mode, endpoints, deliveries]);

  useEffect(() => {
    alive.current = true;
    const pending = timers.current;
    return () => {
      alive.current = false;
      pending.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  function later(fn: () => void, ms: number) {
    const id = window.setTimeout(() => {
      if (alive.current) fn();
    }, ms);
    timers.current.push(id);
  }

  function settle(id: string, attempt: number) {
    later(() => {
      const delivery = deliveriesRef.current.find((item) => item.id === id);
      if (!delivery) return;
      const endpoint = endpointById(endpointsRef.current, delivery.endpointId);
      const currentMode = modeRef.current;

      if (endpoint?.circuit === "open") {
        setDeliveries((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: "retrying",
                  httpStatus: null,
                  latencyMs: null,
                  timeline: [
                    ...item.timeline,
                    { label: "Circuit open — delivery held", httpStatus: null },
                  ],
                }
              : item,
          ),
        );
        return;
      }

      const flakyMiss = currentMode === "flaky" && attempt % 2 === 1;
      const down = currentMode === "down";
      if (down || flakyMiss) {
        const httpStatus = down ? 500 : 503;
        const exhausted = attempt >= delivery.maxAttempts;
        setDeliveries((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: exhausted ? "dead" : "retrying",
                  httpStatus,
                  latencyMs: down ? 1100 : 760,
                  timeline: [
                    ...item.timeline,
                    {
                      label: exhausted
                        ? `Attempt ${attempt} rejected — dead letter`
                        : `Attempt ${attempt} rejected`,
                      httpStatus,
                    },
                  ],
                }
              : item,
          ),
        );
        return;
      }

      if (endpoint?.circuit === "half-open") {
        setEndpoints((list) =>
          list.map((item) =>
            item.id === endpoint.id
              ? { ...item, circuit: "closed", failures: 0 }
              : item,
          ),
        );
      }

      setDeliveries((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                status: "delivered",
                httpStatus: 200,
                latencyMs: 48,
                timeline: [...item.timeline, { label: "Delivered", httpStatus: 200 }],
              }
            : item,
        ),
      );
    }, 700);
  }

  const value: StudioContextValue = {
    deliveries,
    endpoints,
    mode,
    probes,
    setMode,
    resetCircuit(id) {
      setEndpoints((prev) =>
        prev.map((endpoint) =>
          endpoint.id === id
            ? { ...endpoint, circuit: "closed", failures: 0 }
            : endpoint,
        ),
      );
    },
    replay(id) {
      const current = deliveriesRef.current.find((delivery) => delivery.id === id);
      if (!current || current.status === "queued" || current.status === "delivered") {
        return;
      }
      const attempt = current.attempt + 1;
      const next = deliveriesRef.current.map((delivery) =>
        delivery.id === id
          ? {
              ...delivery,
              status: "queued" as const,
              attempt,
              httpStatus: null,
              latencyMs: null,
              timeline: [
                ...delivery.timeline,
                { label: "Replay queued", httpStatus: null },
              ],
            }
          : delivery,
      );
      deliveriesRef.current = next;
      setDeliveries(next);
      settle(id, attempt);
    },
    sendTest({ eventType, endpointId }) {
      const id = nextId("evt");
      const delivery: Delivery = {
        id,
        eventType,
        endpointId,
        attempt: 1,
        maxAttempts: 5,
        status: "queued",
        httpStatus: null,
        latencyMs: null,
        signature: "t=local,v1=demo",
        payload: { source: "studio", event: eventType },
        timeline: [{ label: "Signed and queued", httpStatus: null }],
      };
      const next = [delivery, ...deliveriesRef.current];
      deliveriesRef.current = next;
      setDeliveries(next);
      settle(id, 1);
      return id;
    },
    fireProbe() {
      const response = modeResponse(modeRef.current);
      const probe: Probe = {
        id: nextId("prb"),
        mode: modeRef.current,
        httpStatus: response.httpStatus,
        body: response.body,
      };
      setProbes((prev) => [probe, ...prev].slice(0, 6));
    },
  };

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio() {
  const value = useContext(StudioContext);
  if (!value) {
    throw new Error("useStudio must be used inside StudioProvider");
  }
  return value;
}
