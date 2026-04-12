import type { GestureTelemetry } from "./gestureEngine";

export function formatPoseLabel(pose?: GestureTelemetry["pose"]): string {
  if (pose === "phone-hand") return "打电话";
  if (pose === "fist") return "握拳";
  if (pose === "pinch") return "捏合";
  if (pose === "thumbs-up") return "竖起拇指";
  if (pose === "open-palm") return "张开手掌";
  if (pose === "v-sign") return "V 手势";
  if (pose === "pointing") return "单指指向";
  return "未知";
}

export function formatPoseTrackingLabel(pose?: GestureTelemetry["pose"]): string {
  const label = formatPoseLabel(pose);
  return label === "未知" ? "未知 · detecting" : `${label} · tracking`;
}
