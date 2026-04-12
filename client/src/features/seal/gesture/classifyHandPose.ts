import type { HandPoint } from "./gestureEngine";

export type HandPose =
  | "unknown"
  | "pinch"
  | "thumbs-up"
  | "open-palm"
  | "v-sign"
  | "pointing"
  | "phone-hand"
  | "fist";

function distance2D(a: HandPoint, b: HandPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function isFingerExtended(landmarks: HandPoint[], tip: number, pip: number): boolean {
  const tipPoint = landmarks[tip];
  const pipPoint = landmarks[pip];
  if (!tipPoint || !pipPoint) return false;
  return tipPoint.y < pipPoint.y;
}

function isThumbExtended(landmarks: HandPoint[]): boolean {
  const thumbTip = landmarks[4];
  const thumbIp = landmarks[3];
  const thumbMcp = landmarks[2];
  if (!thumbTip || !thumbIp || !thumbMcp) return false;

  const tipDistance = distance2D(thumbTip, thumbMcp);
  const ipDistance = distance2D(thumbIp, thumbMcp);
  return tipDistance > ipDistance * 1.15;
}

export function classifyHandPose(landmarks: HandPoint[], pinchDistance?: number): HandPose {
  if (landmarks.length < 21) return "unknown";

  const thumbExtended = isThumbExtended(landmarks);
  const indexExtended = isFingerExtended(landmarks, 8, 6);
  const middleExtended = isFingerExtended(landmarks, 12, 10);
  const ringExtended = isFingerExtended(landmarks, 16, 14);
  const pinkyExtended = isFingerExtended(landmarks, 20, 18);
  const allMainFingersFolded = !indexExtended && !middleExtended && !ringExtended && !pinkyExtended;

  if (typeof pinchDistance === "number" && pinchDistance < 0.05) {
    return "pinch";
  }

  if (thumbExtended && !indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
    const thumbTip = landmarks[4];
    const indexMcp = landmarks[5];
    if (thumbTip && indexMcp && distance2D(thumbTip, indexMcp) > 0.12) {
      return "thumbs-up";
    }
  }

  if (thumbExtended && !indexExtended && !middleExtended && !ringExtended && pinkyExtended) {
    return "phone-hand";
  }

  if (indexExtended && middleExtended && ringExtended && pinkyExtended) {
    return "open-palm";
  }

  if (indexExtended && middleExtended && !ringExtended && !pinkyExtended) {
    const spread = distance2D(landmarks[8], landmarks[12]);
    if (spread > 0.07) {
      return "v-sign";
    }
  }

  if (indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
    return "pointing";
  }

  if (!thumbExtended && allMainFingersFolded) {
    return "fist";
  }

  return "unknown";
}
