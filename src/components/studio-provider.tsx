"use client";

import {
  createContext,
  useCallback,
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
  loading: boolean;
  error: string | null;
  clearError: () => void;
  reload: () => Promise<void>;
  setMode: (mode: SimulatorMode) => Promise<void>;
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
  let data: (T & { error?: string }) | null = null;
  try {
    data = (await response.json()) as T & { error?: string };
  } catch {
    data = null;
  }
  if (!response.ok) {
    throw new Error(data?.error ?? `Request failed (${response.status})`);
  }
  if (!data) {
    throw new Error("Empty response from server");
  }
  return data;
}

export function StudioProvider({ children }: { children: ReactNode }) {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [mode, setModeState] = useState<SimulatorMode>("healthy");
  const [probes, setProbes] = useState<Probe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const modeRef = useRef(mode);
  const endpointsRef = useRef(endpoints);
  const deliveriesRef = useRef(deliveries);

  useEffect(() => {
    modeRef.current = mode;
    endpointsRef.current = endpoints;
    deliveriesRef.current = deliveries;
  }, [mode, endpoints, deliveries]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [endpointResponse, eventResponse, simulatorResponse] = await Promise.all([
        fetch("/api/v1/endpoints"),
        fetch("/api/v1/events"),
        fetch("/api/v1/simulator"),
      ]);
      const [endpointData, eventData, simulatorData] = await Promise.all([
        readJson<{ endpoints: Endpoint[] }>(endpointResponse),
        readJson<{ events: Delivery[] }>(eventResponse),
        readJson<{ mode: SimulatorMode }>(simulatorResponse),
      ]);
      setEndpoints(endpointData.endpoints);
      setDeliveries(eventData.events);
      setModeState(simulatorData.mode);
    } catch (err) {
      console.error("Failed to load studio data", err);
      setError(err instanceof Error ? err.message : "Failed to load studio data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const [endpointResponse, eventResponse, simulatorResponse] = await Promise.all([
          fetch("/api/v1/endpoints"),
          fetch("/api/v1/events"),
          fetch("/api/v1/simulator"),
        ]);
        const [endpointData, eventData, simulatorData] = await Promise.all([
          readJson<{ endpoints: Endpoint[] }>(endpointResponse),
          readJson<{ events: Delivery[] }>(eventResponse),
          readJson<{ mode: SimulatorMode }>(simulatorResponse),
        ]);
        if (cancelled) return;
        setEndpoints(endpointData.endpoints);
        setDeliveries(eventData.events);
        setModeState(simulatorData.mode);
      } catch (err) {
        if (cancelled) return;
        console.error("Failed to load studio data", err);
        setError(err instanceof Error ? err.message : "Failed to load studio data");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void init();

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

    setError(null);
    try {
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
      setDeliveries((prev) => [
        data.event,
        ...prev.filter((item) => item.id !== data.event.id),
      ]);
      setEndpoints((prev) =>
        prev.map((item) => (item.id === data.endpoint.id ? data.endpoint : item)),
      );
      return data.event.id;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to send test event";
      setError(message);
      return "";
    }
  }

  async function replay(id: string): Promise<void> {
    const current = deliveriesRef.current.find((item) => item.id === id);
    if (!current) return;

    setError(null);
    try {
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to replay event");
    }
  }

  async function setMode(next: SimulatorMode): Promise<void> {
    const previous = modeRef.current;
    setModeState(next);
    modeRef.current = next;
    setError(null);
    try {
      const response = await fetch("/api/v1/simulator", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: next }),
      });
      await readJson<{ mode: SimulatorMode }>(response);
    } catch (err) {
      setModeState(previous);
      modeRef.current = previous;
      setError(err instanceof Error ? err.message : "Failed to update simulator mode");
    }
  }

  async function fireProbe(): Promise<void> {
    setError(null);
    try {
      const response = await fetch("/api/v1/simulator/target");
      const body = await response.text();
      const probe: Probe = {
        id: probeId(),
        mode: modeRef.current,
        httpStatus: response.status,
        body,
      };
      setProbes((prev) => [probe, ...prev].slice(0, 6));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reach simulator target");
    }
  }

  async function resetCircuit(id: string): Promise<void> {
    setError(null);
    try {
      const response = await fetch(`/api/v1/endpoints/${id}/reset`, { method: "POST" });
      const data = await readJson<{ endpoint: Endpoint }>(response);
      setEndpoints((prev) => prev.map((item) => (item.id === id ? data.endpoint : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset circuit");
    }
  }

  const value: StudioContextValue = {
    deliveries,
    endpoints,
    mode,
    probes,
    loading,
    error,
    clearError: () => setError(null),
    reload: loadData,
    setMode,
    replay,
    sendTest,
    fireProbe,
    resetCircuit,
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
