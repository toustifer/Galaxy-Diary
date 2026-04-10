import { useRef, useState } from "react";
import "../styles/tokens.css";
import "../styles/app.css";
import type { MemoryEntry } from "../domain/memoryEntry";
import { RecordView } from "../features/record/RecordView";
import { RefineSealView } from "../features/seal/RefineSealView";
import { GalaxyView } from "../features/galaxy/GalaxyView";
import { GestureShowcase } from "../features/seal/GestureShowcase";
import { extractMemoryFromTranscript } from "../services/extraction/extractMemory";
import type { GestureTelemetry } from "../features/seal/gesture/gestureEngine";
import { GestureDebugPanel } from "../features/seal/gesture/GestureDebugPanel";
import { mockModeEntries } from "../mocks/mockMode";
import { RuntimeLogPanel } from "./RuntimeLogPanel";
import type { RuntimeLogEntry } from "./RuntimeLogPanel";

export type Screen = "create" | "refine";
type VoiceControlState = "idle" | "start-requested" | "stop-requested";

const createEntryId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `entry-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export function AppShell() {
  const [screen, setScreen] = useState<Screen>("create");
  const [transcript, setTranscript] = useState("");
  const [entries, setEntries] = useState<MemoryEntry[]>(mockModeEntries);
  const [isSealing, setIsSealing] = useState(false);
  const [gestureStatus, setGestureStatus] = useState("在同一页面里独立测试手势识别与日记输入。");
  const [debugVisible, setDebugVisible] = useState(false);
  const [runtimeLogVisible, setRuntimeLogVisible] = useState(true);
  const [runtimeLogs, setRuntimeLogs] = useState<RuntimeLogEntry[]>([]);
  const [gestureTelemetry, setGestureTelemetry] = useState<GestureTelemetry | null>(null);
  const [gestureTriggerMessage, setGestureTriggerMessage] = useState("");
  const [voiceControlState, setVoiceControlState] = useState<VoiceControlState>("idle");
  const [voiceControlSignal, setVoiceControlSignal] = useState<{
    action: "start" | "stop";
    nonce: number;
  } | null>(null);
  const lastTelemetryRef = useRef<GestureTelemetry | null>(null);

  const appendRuntimeLog = (
    source: string,
    message: string,
    level: RuntimeLogEntry["level"] = "info",
    detail?: string
  ) => {
    const entry: RuntimeLogEntry = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      at: Date.now(),
      source,
      level,
      message,
      detail
    };
    setRuntimeLogs((prev) => [...prev, entry].slice(-300));
  };

  const handleGestureTelemetry = (telemetry: GestureTelemetry) => {
    const previous = lastTelemetryRef.current;
    lastTelemetryRef.current = telemetry;
    setGestureTelemetry(telemetry);

    const distance = telemetry.pinchDistance ?? 0;
    const previousDistance = previous?.pinchDistance ?? 0;
    const distanceDelta = Math.abs(distance - previousDistance);
    const stateChanged = previous?.state !== telemetry.state || previous?.source !== telemetry.source;
    if (stateChanged || distanceDelta >= 0.01) {
      appendRuntimeLog(
        "gesture-telemetry",
        telemetry.state,
        telemetry.state === "fallback" ? "warn" : "info",
        `source=${telemetry.source}; pinch=${distance.toFixed(4)}; detail=${telemetry.detail ?? "-"}`
      );
    }
  };

  let screenContent = null;

  if (screen === "refine") {
    screenContent = (
      <RefineSealView
        transcript={transcript}
        onReopenSelected={(reopenAt) => {
          appendRuntimeLog("seal", "reopen_selected", "info", reopenAt);
        }}
        onSealed={(payload) => {
          appendRuntimeLog("seal", "seal_started", "info", `byGesture=${payload.sealedByGesture}`);
          setIsSealing(true);
          void (async () => {
            try {
              const extraction = await extractMemoryFromTranscript(transcript);
              const entry: MemoryEntry = {
                id: createEntryId(),
                createdAt: new Date().toISOString(),
                rawTranscript: transcript,
                memoryTitle: extraction.memoryTitle,
                emotionTag: extraction.emotionTag,
                futureMessage: extraction.futureMessage,
                reopenAt: payload.reopenAt,
                sealedByGesture: payload.sealedByGesture
              };
              setEntries((prev) => [entry, ...prev]);
              setScreen("create");
              appendRuntimeLog("seal", "seal_completed", "info", `entryId=${entry.id}`);
            } catch (error) {
              const detail = error instanceof Error ? error.message : "unknown error";
              appendRuntimeLog("seal", "seal_failed", "error", detail);
            } finally {
              setIsSealing(false);
            }
          })();
        }}
      />
    );
  } else {
    screenContent = (
      <div className="create-studio" data-testid="screen-create">
        <div className="create-studio__hero">
          <div className="create-studio__intro">
            <p className="app-shell__screen-title">写下今天，点亮一颗星</p>
            <p className="app-shell__screen-description">
              语音输入和手势识别现在先分开测试，但仍然放在同一个创作页面里。
            </p>
          </div>
        </div>
        <div className="create-studio__grid">
          <section className="create-studio__panel">
            <RecordView
              controlSignal={voiceControlSignal}
              onVoiceStarted={() => {
                setVoiceControlState("start-requested");
                appendRuntimeLog("voice", "voice_started");
              }}
              onVoiceEvent={(event, detail) => {
                if (event === "voice_stopped" || event === "voice_end") {
                  setVoiceControlState("stop-requested");
                }
                appendRuntimeLog("voice", event, event.includes("error") ? "error" : "info", detail);
              }}
              onSubmit={(value) => {
                setTranscript(value);
                appendRuntimeLog("voice", "record_submitted", "info", `length=${value.length}`);
                setScreen("refine");
              }}
            />
            <div className="create-studio__event-banner" data-testid="voice-control-banner">
              录音状态：
              {voiceControlState === "idle" && " 空闲"}
              {voiceControlState === "start-requested" && " 录音开始"}
              {voiceControlState === "stop-requested" && " 录音结束"}
            </div>
          </section>
          <section className="create-studio__panel">
            <GestureShowcase
              onStatusChange={(status, detail) => {
                const nextStatus =
                  status === "ready"
                    ? "手势识别已独立就绪，可单独观察摄像头与识别状态。"
                    : status === "fallback-ready"
                      ? `手势识别进入回退模式${detail ? `（${detail}）` : ""}`
                      : status === "model-loading"
                        ? "正在加载手势模型..."
                        : "正在请求摄像头权限...";
                setGestureStatus(nextStatus);
                appendRuntimeLog(
                  "gesture",
                  status,
                  status === "fallback-ready" ? "warn" : "info",
                  detail
                );
              }}
              onTelemetry={handleGestureTelemetry}
              onPinchDetected={() => {
                setVoiceControlState("start-requested");
                setVoiceControlSignal({ action: "start", nonce: Date.now() });
                setGestureTriggerMessage("已触发录音开始。");
                appendRuntimeLog("gesture", "pinch_signal_received", "info", "voice=recording-start");
              }}
              onOpenPalmHold={() => {
                setVoiceControlState("stop-requested");
                setVoiceControlSignal({ action: "stop", nonce: Date.now() });
                setGestureTriggerMessage("已触发录音结束。");
                appendRuntimeLog("gesture", "open_palm_hold_received", "info", "voice=recording-stop");
              }}
            />
            {gestureTriggerMessage && (
              <div className="create-studio__event-banner" data-testid="gesture-trigger-banner">
                {gestureTriggerMessage}
              </div>
            )}
          </section>
        </div>
        <GalaxyView
          entries={entries}
          showOnboarding={entries.length === 0}
          gestureStatus={gestureStatus}
        />
      </div>
    );
  }

  return (
    <div className="app-shell" data-testid="app-shell">
      <div className="app-shell__layer">
        <header className="app-shell__header">
          <p className="app-shell__label">时间胶囊银河</p>
          <h1 className="app-shell__title">龙虾记忆胶囊</h1>
          <p className="app-shell__subtitle">
            一个页面里分别测试日记输入、语音识别与手势识别。
          </p>
          <div className="app-shell__toolbar">
            <button type="button" onClick={() => setDebugVisible((prev) => !prev)}>
              {debugVisible ? "关闭调试" : "手势调试"}
            </button>
            <button type="button" onClick={() => setRuntimeLogVisible((prev) => !prev)}>
              {runtimeLogVisible ? "隐藏日志" : "运行日志"}
            </button>
          </div>
        </header>

        <section className="app-shell__screen" data-testid={`screen-section-${screen}`}>
          {screenContent}
        </section>
        {debugVisible && (
          <GestureDebugPanel
            telemetry={gestureTelemetry}
            logs={[]}
            onClose={() => setDebugVisible(false)}
          />
        )}
        {runtimeLogVisible && (
          <RuntimeLogPanel
            logs={runtimeLogs}
            onClose={() => setRuntimeLogVisible(false)}
            onClear={() => setRuntimeLogs([])}
          />
        )}
        {isSealing && (
          <footer className="app-shell__hint">正在封存记忆...</footer>
        )}
      </div>
    </div>
  );
}
