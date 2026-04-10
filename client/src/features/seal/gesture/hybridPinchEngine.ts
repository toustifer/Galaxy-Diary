import type { GestureEngine, GestureTelemetry } from "./gestureEngine";
import { MediaPipePinchEngine } from "./mediaPipePinchEngine";
import { MockPinchEngine } from "./mockPinchEngine";

export class HybridPinchEngine implements GestureEngine {
  private activeEngine: GestureEngine | null = null;
  private mediaPipeEngine: MediaPipePinchEngine | null = null;

  async start(
    onPinch: () => void,
    onStatus?: (
      status: "requesting-camera" | "model-loading" | "ready" | "fallback-ready",
      detail?: string
    ) => void,
    onTelemetry?: (telemetry: GestureTelemetry) => void
  ): Promise<void> {
    const mediaPipe = new MediaPipePinchEngine();
    this.mediaPipeEngine = mediaPipe;

    try {
      this.activeEngine = mediaPipe;
      await mediaPipe.start(onPinch, onStatus, onTelemetry);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Gesture model failed to initialize";
      onStatus?.("fallback-ready", message);
      mediaPipe.stop();
      const fallback = new MockPinchEngine();
      this.activeEngine = fallback;
      fallback.start(onPinch, onStatus, onTelemetry);
    }
  }

  stop(): void {
    this.activeEngine?.stop();
    this.mediaPipeEngine?.stop();
    this.activeEngine = null;
    this.mediaPipeEngine = null;
  }
}
