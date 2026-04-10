import { useEffect, useMemo, useRef, useState } from "react";
import type { GestureEngine } from "./gesture/gestureEngine";
import { HybridPinchEngine } from "./gesture/hybridPinchEngine";

type SealGestureProps = {
  reopenAt: string;
  onSeal: (sealedByGesture: boolean) => void;
};

export function SealGesture({ reopenAt, onSeal }: SealGestureProps) {
  const engineRef = useRef<GestureEngine | null>(null);
  const [status, setStatus] = useState("请授权摄像头并捏合手势完成封存，也可使用回退按钮。");

  const engine = useMemo(() => new HybridPinchEngine(), []);

  useEffect(() => {
    void engine.start(
      () => {
        setStatus("手势识别成功。");
        onSeal(true);
      },
      (nextStatus) => {
        if (nextStatus === "requesting-camera") {
          setStatus("正在请求摄像头权限...");
        } else if (nextStatus === "model-loading") {
          setStatus("正在加载手势模型...");
        } else if (nextStatus === "ready") {
          setStatus("摄像头已就绪，请捏合手势完成封存。");
        } else {
          setStatus("摄像头不可用，可按 G 或使用回退按钮。");
        }
      }
    );
    engineRef.current = engine;
    return () => {
      engineRef.current?.stop();
    };
  }, [engine, onSeal]);

  return (
    <div className="seal-gesture">
      <p className="seal-gesture__status">{status}</p>
      <p className="seal-gesture__hint">
        可按 “G” 或点击回退按钮，将这条记忆封存到 {new Date(reopenAt).toLocaleDateString()}。
      </p>
      <button type="button" onClick={() => onSeal(false)}>
        立即封存
      </button>
    </div>
  );
}
