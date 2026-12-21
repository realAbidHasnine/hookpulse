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
  endpointById,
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
  replay: (id: string) => Promise<void>;
  sendTest: (input: { eventType: string; endpointId: string }) => Promise<string>;
  fireProbe: () => Promise<void>;
  resetCircuit: (id: string) => Promise<void>;
};

const StudioContext = createContext<StudioContextValue | null>(null);

function probeId() {
  return `prb_${Math.random().toString(36).slice(2, 8)}`;
}

async function readJson<T>(response: Response): Promise<T> {
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error ?? `request failed: ${response.status}`);
  }
  return data;
}

export function StudioProvider({ children }: { children: ReactNode }) {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [mode, setModeState] = useState<SimulatorMode>("healthy");
  const [probes, setProbes] = useState<Probe[]>([]);
  const [ready, setReady] = useState(false);

  const modeRef = useRef(mode);
  const endpointsRef = useRef(endpoints);
  const deliveriesRef = useRef(deliveries);

  useEffect(() => {
    modeRef.current = mode;
    endpointsRef.current = endpoints;
    deliveriesRef.current = deliveries;
  }, [mode, endpoints, deliveries]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [endpointResponse, eventResponse, simulatorResponse] = await Promise.all([
        fetch("/api/v1/endpoints"),
        fetch("/api/v1/events"),
        fetch("/api/v1/simulator"),
      ]);
      const endpointData = await readJson<{ endpoints: Endpoint[] }>(endpointResponse);
      const eventData = await readJson<{ events: Delivery[] }>(eventResponse);
      const simulatorData = await readJson<{ mode: SimulatorMode }>(simulatorResponse);
      if (cancelled) return;
      setEndpoints(endpointData.endpoints);
      setDeliveries(eventData.events);
      setModeState(simulatorData.mode);
      setReady(true);
    }

    load().catch((error) => {
      console.error("Failed to load studio data", error);
      setReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  async function sendTest({
    eventType,
    endpointId,
  }: {
    eventType: string;
    endpointId: string;
  }): Promise<string> {
    const endpoint = endpointById(endpointsRef.current, endpointId);
    if (!endpoint) return "";

    const response = await fetch("/api/v1/webhooks/ingest", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        endpointId,
        eventType,
        payload: { source: "studio", event: eventType },
      }),
    });
    const data = await readJson<{ event: Delivery; endpoint: Endpoint }>(response);
    setDeliveries((prev) => [data.event, ...prev.filter((item) => item.id !== data.event.id)]);
    setEndpoints((prev) =>
      prev.map((item) => (item.id === data.endpoint.id ? data.endpoint : item)),
    );
    return data.event.id;
  }

  async function replay(id: string): Promise<void> {
    const current = deliveriesRef.current.find((item) => item.id === id);
    if (!current) return;

    const response = await fetch("/api/v1/webhooks/replay", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const data = await readJson<{ event: Delivery; endpoint: Endpoint }>(response);
    setDeliveries((prev) => prev.map((item) => (item.id === id ? data.event : item)));
    setEndpoints((prev) =>
      prev.map((item) => (item.id === data.endpoint.id ? data.endpoint : item)),
    );
  }

  function setMode(next: SimulatorMode) {
    setModeState(next);
    void fetch("/api/v1/simulator", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: next }),
    });
  }

  async function fireProbe() {
    const response = await fetch("/api/v1/simulator/target");
    const body = await response.text();
    const probe: Probe = {
      id: probeId(),
      mode: modeRef.current,
      httpStatus: response.status,
      body,
    };
    setProbes((prev) => [probe, ...prev].slice(0, 6));
  }

  async function resetCircuit(id: string) {
    const response = await fetch(`/api/v1/endpoints/${id}/reset`, { method: "POST" });
    const data = await readJson<{ endpoint: Endpoint }>(response);
    setEndpoints((prev) => prev.map((item) => (item.id === id ? data.endpoint : item)));
  }

  const value: StudioContextValue = {
    deliveries,
    endpoints,
    mode,
    probes,
    setMode,
    replay,
    sendTest,
    fireProbe,
    resetCircuit,
  };

  return (
    <StudioContext.Provider value={value}>
      {ready ? children : <div className="min-h-full" />}
    </StudioContext.Provider>
  );
}

export function useStudio() {
  const value = useContext(StudioContext);
  if (!value) {
    throw new Error("useStudio must be used inside StudioProvider");
  }
  return value;
}
