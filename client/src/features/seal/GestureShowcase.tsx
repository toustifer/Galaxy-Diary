import { useEffect, useMemo, useRef, useState } from "react";
import type { GestureTelemetry } from "./gesture/gestureEngine";
import {
  setGestureConsumers,
  subscribeGesturePinch,
  subscribeGestureStatus,
  subscribeGestureTelemetry
} from "./gesture/sharedGestureHub";

export type GestureDiagnosticsSnapshot = {
  enabled: boolean;
  status: string;
  poseLabel: string;
  telemetrySummary: string;
  detail: string;
  landmarkCount: number;
};

type GestureShowcaseProps = {
  onStatusChange?: (status: string, detail?: string) => void;
  onTelemetry?: (telemetry: GestureTelemetry) => void;
  onPinchDetected?: () => void;
  onOpenPalmHold?: () => void;
  onDiagnosticsChange?: (snapshot: GestureDiagnosticsSnapshot) => void;
  showDiagnostics?: boolean;
};

function formatPoseLabel(pose?: GestureTelemetry["pose"]): string {
  if (pose === "phone-hand") return "打电话";
  if (pose === "fist") return "握拳";
  if (pose === "pinch") return "捏合";
  if (pose === "thumbs-up") return "竖起拇指";
  if (pose === "open-palm") return "张开手掌";
  if (pose === "v-sign") return "V 手势";
  if (pose === "pointing") return "单指指向";
  return "未知";
}

function formatStatus(
  status: "requesting-camera" | "model-loading" | "ready" | "fallback-ready",
  detail?: string
): string {
  if (status === "requesting-camera") {
    return "正在请求摄像头权限...";
  }
  if (status === "model-loading") {
    return "正在加载手势模型...";
  }
  if (status === "ready") {
    return "摄像头已就绪，正在独立展示手势识别状态。";
  }
  return `摄像头或模型不可用${detail ? `：${detail}` : ""}`;
}

export function GestureShowcase({
  onStatusChange,
  onTelemetry,
  onPinchDetected,
  onOpenPalmHold,
  onDiagnosticsChange,
  showDiagnostics = true
}: GestureShowcaseProps) {
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState("尚未启动手势识别。");
  const [telemetry, setTelemetry] = useState<GestureTelemetry | null>(null);
  const openPalmStartAtRef = useRef<number | null>(null);
  const openPalmLatchedRef = useRef(false);
  const lastDiagnosticsSignatureRef = useRef("");

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const unsubscribeStatus = subscribeGestureStatus((update) => {
      const next = formatStatus(update.status, update.detail);
      setStatus(next);
      onStatusChange?.(update.status, update.detail);
    });
    const unsubscribeTelemetry = subscribeGestureTelemetry((nextTelemetry) => {
      setTelemetry(nextTelemetry);
      onTelemetry?.(nextTelemetry);
    });
    const unsubscribePinch = subscribeGesturePinch(() => {
      onPinchDetected?.();
    });

    return () => {
      unsubscribeStatus();
      unsubscribeTelemetry();
      unsubscribePinch();
    };
  }, [enabled, onPinchDetected, onStatusChange, onTelemetry]);

  useEffect(() => {
    setGestureConsumers({ debug: enabled, detect: enabled });
    if (!enabled) {
      setStatus("尚未启动手势识别。");
      setTelemetry(null);
      openPalmStartAtRef.current = null;
      openPalmLatchedRef.current = false;
    } else {
      setStatus("正在启动手势识别...");
    }
    return () => {
      setGestureConsumers({ debug: false, detect: false });
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !telemetry?.landmarks || telemetry.state === "fallback") {
      openPalmStartAtRef.current = null;
      openPalmLatchedRef.current = false;
      return;
    }
    if (telemetry.pose !== "open-palm") {
      openPalmStartAtRef.current = null;
      openPalmLatchedRef.current = false;
      return;
    }
    if (openPalmStartAtRef.current === null) {
      openPalmStartAtRef.current = telemetry.at;
      return;
    }
    const heldForMs = telemetry.at - openPalmStartAtRef.current;
    if (!openPalmLatchedRef.current && heldForMs >= 600) {
      openPalmLatchedRef.current = true;
      onOpenPalmHold?.();
    }
  }, [enabled, onOpenPalmHold, telemetry]);

  const telemetrySummary = useMemo(() => {
    if (!telemetry) {
      return "等待第一帧手势数据。";
    }
    const pinch = telemetry.pinchDistance;
    const pinchText = pinch === undefined ? "-" : pinch.toFixed(4);
    return `source=${telemetry.source} | state=${telemetry.state} | pose=${formatPoseLabel(telemetry.pose)} | pinch=${pinchText}`;
  }, [telemetry]);

  useEffect(() => {
    const snapshot = {
      enabled,
      status,
      poseLabel: formatPoseLabel(telemetry?.pose),
      telemetrySummary,
      detail: telemetry?.detail ?? "暂无",
      landmarkCount: telemetry?.landmarks?.length ?? 0
    };
    const signature = JSON.stringify(snapshot);
    if (signature === lastDiagnosticsSignatureRef.current) return;
    lastDiagnosticsSignatureRef.current = signature;
    onDiagnosticsChange?.(snapshot);
  }, [enabled, onDiagnosticsChange, status, telemetry, telemetrySummary]);

  return (
    <section className="gesture-showcase" data-testid="gesture-showcase">
      <div className="gesture-showcase__header">
        <p className="gesture-showcase__eyebrow">手势识别</p>
        <h3>独立测试摄像头与手势状态</h3>
      </div>
      <p className="gesture-showcase__hint">当前可控手势：打电话开始，点赞继续/确认，捏合选择/打开，单指高亮，握拳关闭。</p>
      <p className="gesture-showcase__status">{status}</p>
      <div className="gesture-showcase__actions">
        <button type="button" onClick={() => setEnabled((prev) => !prev)}>
          {enabled ? "停止手势识别" : "启动手势识别"}
        </button>
      </div>
      {showDiagnostics && (
        <div className="gesture-showcase__diag">
          <p>当前手势：{formatPoseLabel(telemetry?.pose)}</p>
          <p>当前摘要：{telemetrySummary}</p>
          <p>最近详情：{telemetry?.detail ?? "暂无"}</p>
          <p>关键点数：{telemetry?.landmarks?.length ?? 0}</p>
        </div>
      )}
    </section>
  );
}
