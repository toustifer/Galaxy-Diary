import type { HandPose } from "./classifyHandPose";

export type HandPoint = {
  x: number;
  y: number;
  z?: number;
};

export type GestureTelemetry = {
  source: "mediapipe" | "fallback";
  state: "tracking" | "no-hand" | "pinch-detected" | "fallback";
  pinchDistance?: number;
  landmarks?: HandPoint[];
  pose?: HandPose;
  detail?: string;
  at: number;
};

export interface GestureEngine {
  start(
    onPinch: () => void,
    onStatus?: (
      status: "requesting-camera" | "model-loading" | "ready" | "fallback-ready",
      detail?: string
    ) => void,
    onTelemetry?: (telemetry: GestureTelemetry) => void
  ): void | Promise<void>;
  stop(): void;
}
