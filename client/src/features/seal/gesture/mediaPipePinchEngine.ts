import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import type { GestureEngine, GestureTelemetry, HandPoint } from "./gestureEngine";
import { acquireCameraStream, releaseCameraStream } from "./cameraStream";
import { classifyHandPose } from "./classifyHandPose";

const MODEL_ASSET_PATH = "/mediapipe/models/hand_landmarker.task";
const WASM_PATH = "/mediapipe/wasm";

function distance2D(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export class MediaPipePinchEngine implements GestureEngine {
  private videoEl: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private handLandmarker: HandLandmarker | null = null;
  private rafId: number | null = null;
  private active = false;
  private lastTriggeredAt = 0;
  private pinchHoldStartAt: number | null = null;
  private pinchLatched = false;

  async start(
    onPinch: () => void,
    onStatus?: (
      status: "requesting-camera" | "model-loading" | "ready" | "fallback-ready",
      detail?: string
    ) => void,
    onTelemetry?: (telemetry: GestureTelemetry) => void
  ): Promise<void> {
    if (this.active) return;
    this.active = true;

    onStatus?.("requesting-camera");
    this.stream = await acquireCameraStream();

    this.videoEl = document.createElement("video");
    this.videoEl.autoplay = true;
    this.videoEl.playsInline = true;
    this.videoEl.muted = true;
    this.videoEl.srcObject = this.stream;
    await this.videoEl.play();

    onStatus?.("model-loading");
    const vision = await FilesetResolver.forVisionTasks(WASM_PATH);
    this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL_ASSET_PATH, delegate: "CPU" },
      runningMode: "VIDEO",
      numHands: 1
    });

    onStatus?.("ready");
    const loop = () => {
      if (!this.active || !this.videoEl || !this.handLandmarker) return;
      const now = performance.now();
      const result = this.handLandmarker.detectForVideo(this.videoEl, now);
      const points = result.landmarks?.[0];

      if (points?.[4] && points?.[8]) {
        const pinchDistance = distance2D(points[4], points[8]);
        const landmarks = points.map<HandPoint>((point) => ({
          x: point.x,
          y: point.y,
          z: point.z
        }));
        const pose = classifyHandPose(landmarks, pinchDistance);
        onTelemetry?.({
          source: "mediapipe",
          state: "tracking",
          pinchDistance,
          landmarks,
          pose,
          at: Date.now()
        });
        const cooldownMs = 1200;
        const pinchStartThreshold = 0.05;
        const pinchReleaseThreshold = 0.07;
        const pinchHoldMs = 300;

        if (pinchDistance < pinchStartThreshold) {
          if (this.pinchHoldStartAt === null) {
            this.pinchHoldStartAt = now;
          }
          const heldForMs = now - this.pinchHoldStartAt;
          if (!this.pinchLatched && heldForMs >= pinchHoldMs && now - this.lastTriggeredAt > cooldownMs) {
            this.lastTriggeredAt = now;
            this.pinchLatched = true;
            onTelemetry?.({
              source: "mediapipe",
              state: "pinch-detected",
              pinchDistance,
              landmarks,
              pose: "pinch",
              detail: `pinch_hold_ms=${Math.round(heldForMs)}`,
              at: Date.now()
            });
            onPinch();
          }
        } else if (pinchDistance > pinchReleaseThreshold) {
          this.pinchHoldStartAt = null;
          this.pinchLatched = false;
        }
      } else {
        this.pinchHoldStartAt = null;
        this.pinchLatched = false;
        onTelemetry?.({
          source: "mediapipe",
          state: "no-hand",
          pose: "unknown",
          detail: "No hand detected in frame.",
          at: Date.now()
        });
      }

      this.rafId = requestAnimationFrame(loop);
    };

    this.rafId = requestAnimationFrame(loop);
  }

  stop(): void {
    this.active = false;
    this.pinchHoldStartAt = null;
    this.pinchLatched = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.handLandmarker?.close();
    this.handLandmarker = null;
    if (this.videoEl) {
      this.videoEl.srcObject = null;
      this.videoEl = null;
    }
    if (this.stream) {
      releaseCameraStream();
      this.stream = null;
    }
  }
}
