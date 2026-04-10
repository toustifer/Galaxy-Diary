import type { GestureEngine, GestureTelemetry } from "./gestureEngine";
import { HybridPinchEngine } from "./hybridPinchEngine";

type StatusUpdate = {
  status: "requesting-camera" | "model-loading" | "ready" | "fallback-ready";
  detail?: string;
};

type TelemetryListener = (telemetry: GestureTelemetry) => void;
type StatusListener = (update: StatusUpdate) => void;
type PinchListener = () => void;

let engine: GestureEngine | null = null;
let running = false;
let debugEnabled = false;
let detectEnabled = false;

const telemetryListeners = new Set<TelemetryListener>();
const statusListeners = new Set<StatusListener>();
const pinchListeners = new Set<PinchListener>();

async function startEngine() {
  if (running) return;
  running = true;
  engine = new HybridPinchEngine();
  await engine.start(
    () => {
      if (!detectEnabled) return;
      pinchListeners.forEach((listener) => listener());
    },
    (status, detail) => {
      statusListeners.forEach((listener) => listener({ status, detail }));
    },
    (telemetry) => {
      telemetryListeners.forEach((listener) => listener(telemetry));
    }
  );
}

function stopEngine() {
  if (!running) return;
  running = false;
  engine?.stop();
  engine = null;
}

function updateEngine() {
  const shouldRun = debugEnabled || detectEnabled;
  if (shouldRun) {
    void startEngine();
    return;
  }
  stopEngine();
}

export function setGestureConsumers(next: { debug: boolean; detect: boolean }) {
  debugEnabled = next.debug;
  detectEnabled = next.detect;
  updateEngine();
}

export function subscribeGestureTelemetry(listener: TelemetryListener) {
  telemetryListeners.add(listener);
  return () => telemetryListeners.delete(listener);
}

export function subscribeGestureStatus(listener: StatusListener) {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

export function subscribeGesturePinch(listener: PinchListener) {
  pinchListeners.add(listener);
  return () => pinchListeners.delete(listener);
}
