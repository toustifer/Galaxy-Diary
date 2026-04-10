import { useEffect, useRef, useState } from "react";
import { acquireCameraStream, releaseCameraStream, supportsCameraAccess } from "../features/seal/gesture/cameraStream";

export function CameraBackdrop() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraState, setCameraState] = useState<"pending" | "live" | "blocked" | "unsupported">("pending");

  useEffect(() => {
    let cancelled = false;
    if (!supportsCameraAccess()) {
      setCameraState("unsupported");
      return;
    }

    void (async () => {
      try {
        const stream = await acquireCameraStream();
        if (cancelled) {
          releaseCameraStream();
          return;
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        if (!cancelled) {
          setCameraState("live");
        }
      } catch {
        if (!cancelled) {
          setCameraState("blocked");
        }
      }
    })();

    return () => {
      cancelled = true;
      releaseCameraStream();
    };
  }, []);

  return (
    <div className={`camera-backdrop camera-backdrop--${cameraState}`} aria-hidden>
      <video ref={videoRef} className="camera-backdrop__video" muted playsInline autoPlay />
      <div className="camera-backdrop__tint" />
    </div>
  );
}
