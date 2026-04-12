import type { GestureEngine, GestureTelemetry } from "./gestureEngine";

export class MockPinchEngine implements GestureEngine {
  private cancel?: () => void;

  start(
    onPinch: () => void,
    onStatus?: (
      status: "requesting-camera" | "model-loading" | "ready" | "fallback-ready",
      detail?: string
    ) => void,
    onTelemetry?: (telemetry: GestureTelemetry) => void
  ): void {
    onStatus?.("fallback-ready", "Using keyboard fallback");
    onTelemetry?.({
      source: "fallback",
      state: "fallback",
      pose: "unknown",
      detail: "Keyboard fallback active. Press G to simulate pinch.",
      at: Date.now()
    });
    const handler = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "g") {
        onTelemetry?.({
          source: "fallback",
          state: "pinch-detected",
          pose: "pinch",
          detail: "Keyboard fallback pinch detected.",
          at: Date.now()
        });
        onPinch();
      }
    };
    window.addEventListener("keydown", handler);
    this.cancel = () => window.removeEventListener("keydown", handler);
  }

  stop(): void {
    this.cancel?.();
    this.cancel = undefined;
  }
}
