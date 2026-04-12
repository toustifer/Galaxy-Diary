import { describe, expect, it } from "vitest";
import { classifyHandPose } from "./classifyHandPose";
import type { HandPoint } from "./gestureEngine";

function createLandmarks(): HandPoint[] {
  return Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.7 }));
}

describe("classifyHandPose", () => {
  it("detects open palm", () => {
    const landmarks = createLandmarks();
    landmarks[8] = { x: 0.4, y: 0.2 };
    landmarks[6] = { x: 0.4, y: 0.42 };
    landmarks[12] = { x: 0.5, y: 0.18 };
    landmarks[10] = { x: 0.5, y: 0.4 };
    landmarks[16] = { x: 0.6, y: 0.22 };
    landmarks[14] = { x: 0.6, y: 0.43 };
    landmarks[20] = { x: 0.7, y: 0.28 };
    landmarks[18] = { x: 0.7, y: 0.48 };

    expect(classifyHandPose(landmarks, 0.08)).toBe("open-palm");
  });

  it("detects v-sign", () => {
    const landmarks = createLandmarks();
    landmarks[8] = { x: 0.35, y: 0.2 };
    landmarks[6] = { x: 0.35, y: 0.42 };
    landmarks[12] = { x: 0.62, y: 0.22 };
    landmarks[10] = { x: 0.62, y: 0.42 };
    landmarks[16] = { x: 0.56, y: 0.8 };
    landmarks[14] = { x: 0.56, y: 0.58 };
    landmarks[20] = { x: 0.66, y: 0.82 };
    landmarks[18] = { x: 0.66, y: 0.6 };

    expect(classifyHandPose(landmarks, 0.09)).toBe("v-sign");
  });

  it("detects pointing", () => {
    const landmarks = createLandmarks();
    landmarks[8] = { x: 0.42, y: 0.18 };
    landmarks[6] = { x: 0.42, y: 0.4 };
    landmarks[12] = { x: 0.54, y: 0.82 };
    landmarks[10] = { x: 0.54, y: 0.58 };
    landmarks[16] = { x: 0.62, y: 0.8 };
    landmarks[14] = { x: 0.62, y: 0.58 };
    landmarks[20] = { x: 0.7, y: 0.82 };
    landmarks[18] = { x: 0.7, y: 0.6 };

    expect(classifyHandPose(landmarks, 0.09)).toBe("pointing");
  });

  it("prioritizes pinch", () => {
    const landmarks = createLandmarks();
    expect(classifyHandPose(landmarks, 0.03)).toBe("pinch");
  });

  it("detects thumbs-up when thumb is extended and other fingers are folded", () => {
    const landmarks = createLandmarks();
    landmarks[2] = { x: 0.43, y: 0.62 };
    landmarks[3] = { x: 0.37, y: 0.44 };
    landmarks[4] = { x: 0.28, y: 0.18 };
    landmarks[5] = { x: 0.5, y: 0.62 };

    landmarks[8] = { x: 0.52, y: 0.76 };
    landmarks[6] = { x: 0.51, y: 0.6 };
    landmarks[12] = { x: 0.58, y: 0.78 };
    landmarks[10] = { x: 0.57, y: 0.61 };
    landmarks[16] = { x: 0.64, y: 0.8 };
    landmarks[14] = { x: 0.63, y: 0.62 };
    landmarks[20] = { x: 0.7, y: 0.81 };
    landmarks[18] = { x: 0.69, y: 0.64 };

    expect(classifyHandPose(landmarks, 0.11)).toBe("thumbs-up");
  });

  it("detects phone-hand when thumb and pinky are extended", () => {
    const landmarks = createLandmarks();
    landmarks[2] = { x: 0.42, y: 0.62 };
    landmarks[3] = { x: 0.31, y: 0.5 };
    landmarks[4] = { x: 0.16, y: 0.36 };

    landmarks[8] = { x: 0.5, y: 0.78 };
    landmarks[6] = { x: 0.49, y: 0.62 };
    landmarks[12] = { x: 0.58, y: 0.8 };
    landmarks[10] = { x: 0.57, y: 0.64 };
    landmarks[16] = { x: 0.66, y: 0.82 };
    landmarks[14] = { x: 0.65, y: 0.66 };
    landmarks[20] = { x: 0.78, y: 0.24 };
    landmarks[18] = { x: 0.72, y: 0.5 };

    expect(classifyHandPose(landmarks, 0.12)).toBe("phone-hand");
  });

  it("detects fist when all fingers are folded", () => {
    const landmarks = createLandmarks();
    landmarks[2] = { x: 0.43, y: 0.62 };
    landmarks[3] = { x: 0.39, y: 0.6 };
    landmarks[4] = { x: 0.38, y: 0.61 };

    landmarks[8] = { x: 0.48, y: 0.74 };
    landmarks[6] = { x: 0.48, y: 0.62 };
    landmarks[12] = { x: 0.56, y: 0.76 };
    landmarks[10] = { x: 0.56, y: 0.63 };
    landmarks[16] = { x: 0.64, y: 0.78 };
    landmarks[14] = { x: 0.64, y: 0.65 };
    landmarks[20] = { x: 0.72, y: 0.8 };
    landmarks[18] = { x: 0.72, y: 0.66 };

    expect(classifyHandPose(landmarks, 0.11)).toBe("fist");
  });
});
