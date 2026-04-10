let sharedStream: MediaStream | null = null;
let pendingStream: Promise<MediaStream> | null = null;
let leaseCount = 0;

export function supportsCameraAccess(): boolean {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

export async function acquireCameraStream(): Promise<MediaStream> {
  if (!supportsCameraAccess()) {
    throw new Error("Camera API is not available in this environment.");
  }

  if (sharedStream) {
    leaseCount += 1;
    return sharedStream;
  }

  if (!pendingStream) {
    pendingStream = navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      })
      .then((stream) => {
        sharedStream = stream;
        return stream;
      })
      .finally(() => {
        pendingStream = null;
      });
  }

  const stream = await pendingStream;
  leaseCount += 1;
  return stream;
}

export function releaseCameraStream(): void {
  if (!sharedStream) return;
  leaseCount = Math.max(leaseCount - 1, 0);
  if (leaseCount > 0) return;

  sharedStream.getTracks().forEach((track) => track.stop());
  sharedStream = null;
}
