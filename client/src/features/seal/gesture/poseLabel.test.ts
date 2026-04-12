import { describe, expect, it } from "vitest";
import { formatPoseLabel, formatPoseTrackingLabel } from "./poseLabel";

describe("poseLabel", () => {
  it("maps known hand poses to approved Chinese labels", () => {
    expect(formatPoseLabel("phone-hand")).toBe("打电话");
    expect(formatPoseLabel("pinch")).toBe("捏合");
    expect(formatPoseLabel("thumbs-up")).toBe("竖起拇指");
    expect(formatPoseLabel("pointing")).toBe("单指指向");
  });

  it("formats a tracking badge for known poses", () => {
    expect(formatPoseTrackingLabel("pinch")).toBe("捏合 · tracking");
  });

  it("falls back to unknown detecting text for missing or unknown poses", () => {
    expect(formatPoseTrackingLabel(undefined)).toBe("未知 · detecting");
  });
});
