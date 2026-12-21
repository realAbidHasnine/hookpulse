import type { SimulatorMode } from "@/lib/studio-data";

let mode: SimulatorMode = "healthy";
let requestCount = 0;

export function getSimulatorMode(): SimulatorMode {
  return mode;
}

export function setSimulatorMode(next: SimulatorMode): SimulatorMode {
  mode = next;
  return mode;
}

export function simulateResponse(): { httpStatus: number; body: string } {
  requestCount += 1;
  if (mode === "healthy") {
    return { httpStatus: 200, body: '{"ok":true}' };
  }
  if (mode === "flaky") {
    const unavailable = requestCount % 2 === 1;
    return unavailable
      ? { httpStatus: 503, body: '{"error":"unavailable"}' }
      : { httpStatus: 200, body: '{"ok":true}' };
  }
  return { httpStatus: 500, body: '{"error":"downstream"}' };
}
