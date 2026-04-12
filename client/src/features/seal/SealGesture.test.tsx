import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GestureShowcase } from "./GestureShowcase";

vi.mock("./gesture/sharedGestureHub", () => ({
  setGestureConsumers: vi.fn(),
  subscribeGestureStatus: (listener: (update: { status: "ready"; detail?: string }) => void) => {
    listener({ status: "ready" });
    return () => undefined;
  },
  subscribeGestureTelemetry: (
    listener: (telemetry: {
      source: "mediapipe";
      state: "tracking";
      pose?:
        | "unknown"
        | "pinch"
        | "thumbs-up"
        | "open-palm"
        | "v-sign"
        | "pointing"
        | "phone-hand"
        | "fist";
      pinchDistance: number;
      detail?: string;
      landmarks: Array<{ x: number; y: number }>;
      at: number;
    }) => void
  ) => {
    listener({
      source: "mediapipe",
      state: "tracking",
      pose: "open-palm",
      pinchDistance: 0.0421,
      detail: "stable-frame",
      landmarks: [{ x: 0.1, y: 0.2 }],
      at: Date.now()
    });
    return () => undefined;
  },
  subscribeGesturePinch: (listener: () => void) => {
    listener();
    return () => undefined;
  }
}));

describe("GestureShowcase", () => {
  it("renders standalone gesture status and telemetry summary", () => {
    const onPinchDetected = vi.fn();
    render(<GestureShowcase onPinchDetected={onPinchDetected} />);

    expect(screen.getByTestId("gesture-showcase")).toBeInTheDocument();
    expect(screen.getByText("独立测试摄像头与手势状态")).toBeInTheDocument();
    expect(screen.getByText("当前可控手势：打电话开始，点赞继续/确认，捏合选择/打开，单指高亮，握拳关闭。")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "启动手势识别" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "启动手势识别" }));

    expect(screen.getByText("正在启动手势识别...")).toBeInTheDocument();
    expect(screen.getByText("当前手势：张开手掌")).toBeInTheDocument();
    expect(screen.getByText(/source=mediapipe \| state=tracking \| pose=张开手掌 \| pinch=0.0421/)).toBeInTheDocument();
    expect(onPinchDetected).toHaveBeenCalledTimes(1);
  });
});
