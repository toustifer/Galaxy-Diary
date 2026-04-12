import { useReducer, useRef, useState } from "react";
import "../styles/tokens.css";
import "../styles/app.css";
import type { MemoryEntry } from "../domain/memoryEntry";
import { RecordView } from "../features/record/RecordView";
import type { VoiceDiagnosticsSnapshot } from "../features/record/RecordView";
import { GalaxyView } from "../features/galaxy/GalaxyView";
import {
  createInitialExperienceState,
  reduceExperienceState
} from "../features/galaxy/experienceFlow";
import { GestureShowcase } from "../features/seal/GestureShowcase";
import { plusDaysIso } from "../features/seal/reopenTime";
import { extractMemoryFromTranscript } from "../services/extraction/extractMemory";
import type { GestureTelemetry } from "../features/seal/gesture/gestureEngine";
import { GestureDebugPanel } from "../features/seal/gesture/GestureDebugPanel";
import { mockModeEntries } from "../mocks/mockMode";
import { RuntimeLogPanel } from "./RuntimeLogPanel";
import type { RuntimeLogEntry } from "./RuntimeLogPanel";

type VoiceControlState = "idle" | "start-requested" | "stop-requested";

const createEntryId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `entry-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const modeLabelMap = {
  idle: "待机",
  "input-listening": "输入中",
  "type-selection": "选择类型",
  "target-preview": "预览目标",
  transforming: "正在生成",
  browsing: "浏览中",
  opened: "内容展开"
} as const;

function isBrowseLikeMode(mode: keyof typeof modeLabelMap) {
  return mode === "idle" || mode === "browsing";
}

export function AppShell() {
  const [experienceState, dispatch] = useReducer(
    reduceExperienceState,
    undefined,
    createInitialExperienceState
  );
  const [entries, setEntries] = useState<MemoryEntry[]>(mockModeEntries);
  const [isSealing, setIsSealing] = useState(false);
  const [gestureStatus, setGestureStatus] = useState("在同一页面里独立测试手势识别与日记输入。");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [debugVisible, setDebugVisible] = useState(false);
  const [showVoiceDiagnostics, setShowVoiceDiagnostics] = useState(true);
  const [showGestureDiagnostics, setShowGestureDiagnostics] = useState(true);
  const [showRuntimeLogs, setShowRuntimeLogs] = useState(true);
  const [runtimeLogs, setRuntimeLogs] = useState<RuntimeLogEntry[]>([]);
  const [gestureTelemetry, setGestureTelemetry] = useState<GestureTelemetry | null>(null);
  const [gestureTriggerMessage, setGestureTriggerMessage] = useState("");
  const [voiceControlState, setVoiceControlState] = useState<VoiceControlState>("idle");
  const [voiceDiagnostics, setVoiceDiagnostics] = useState<VoiceDiagnosticsSnapshot | null>(null);
  const [voiceControlSignal, setVoiceControlSignal] = useState<{
    action: "start" | "stop";
    nonce: number;
  } | null>(null);
  const [lockedEntryId, setLockedEntryId] = useState<string | null>(null);
  const lastTelemetryRef = useRef<GestureTelemetry | null>(null);
  const selectionGestureLockUntilRef = useRef(0);
  const browsePinchCycleRef = useRef<{
    lockedEntryId: string;
    baselinePinchDistance: number;
    lockStartedAt: number;
    openedInCycle: boolean;
  } | null>(null);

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

  const draftTranscript = experienceState.draftText;
  const selectedTarget = experienceState.selectedTarget;

  const clearBrowseLock = () => {
    browsePinchCycleRef.current = null;
    setLockedEntryId(null);
  };

  const isSelectionGestureLocked = () =>
    Date.now() < selectionGestureLockUntilRef.current &&
    (experienceState.mode === "type-selection" || experienceState.mode === "target-preview");

  const startVoiceInput = () => {
    clearBrowseLock();
    setVoiceControlState("start-requested");
    setVoiceControlSignal({ action: "start", nonce: Date.now() });
    setGestureTriggerMessage("已识别打电话手势，开始输入。");
    dispatch({ type: "voice-started" });
    appendRuntimeLog("gesture", "phone_hand_received", "info", "voice=start");
  };

  const continueFromInput = (source: "gesture" | "manual") => {
    clearBrowseLock();
    setVoiceControlState("stop-requested");
    setVoiceControlSignal({ action: "stop", nonce: Date.now() });
    dispatch({ type: "voice-stopped" });
    if (source === "gesture") {
      selectionGestureLockUntilRef.current = Date.now() + 3000;
    }
    if (draftTranscript.trim()) {
      setGestureTriggerMessage(
        source === "gesture"
          ? "已识别点赞，结束输入。3 秒后可选择目标。"
          : "输入结束，请选择“日记星”或“未来流星”。"
      );
    } else {
      setGestureTriggerMessage(
        source === "gesture" ? "已识别点赞，但当前没有内容可继续。" : "已结束输入，但当前没有内容。"
      );
    }
    appendRuntimeLog(
      source === "gesture" ? "gesture" : "voice",
      "input_continued",
      "info",
      "voice=stop"
    );
  };

  const finalizeSelectedTarget = (source: "gesture" | "manual") => {
    clearBrowseLock();
    const trimmed = draftTranscript.trim();
    if (!trimmed) {
      setGestureTriggerMessage("当前没有可生成的内容。");
      appendRuntimeLog(source, "target_confirm_skipped", "warn", "reason=empty-draft");
      return;
    }

    dispatch({ type: "target-confirmed" });
    setIsSealing(true);
    appendRuntimeLog(source, "target_confirmed", "info", `kind=${selectedTarget}`);

    void (async () => {
      try {
        const extraction = await extractMemoryFromTranscript(trimmed);
        const entry: MemoryEntry = {
          id: createEntryId(),
          artifactKind: selectedTarget,
          createdAt: new Date().toISOString(),
          rawTranscript: trimmed,
          memoryTitle: extraction.memoryTitle,
          emotionTag: extraction.emotionTag,
          futureMessage: extraction.futureMessage,
          reopenAt: plusDaysIso(new Date(), 30),
          sealedByGesture: source === "gesture"
        };
        setEntries((prev) => [entry, ...prev]);
        dispatch({ type: "transform-finished" });
        setGestureTriggerMessage(
          entry.artifactKind === "future-comet"
            ? "内容已化作未来流星。"
            : "内容已化作日记星。"
        );
        appendRuntimeLog("seal", "artifact_created", "info", `kind=${entry.artifactKind}; entryId=${entry.id}`);
      } catch (error) {
        const detail = error instanceof Error ? error.message : "unknown error";
        appendRuntimeLog("seal", "artifact_create_failed", "error", detail);
      } finally {
        setIsSealing(false);
      }
    })();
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

    if (isBrowseLikeMode(experienceState.mode)) {
      const activeLock = browsePinchCycleRef.current;

      if (
        previous?.pose === "pinch" &&
        telemetry.pose !== "pinch" &&
        activeLock
      ) {
        if (!activeLock.openedInCycle) {
          setGestureTriggerMessage("已取消当前锁定。");
          appendRuntimeLog(
            "gesture",
            "browse_lock_cancelled",
            "info",
            `entryId=${activeLock.lockedEntryId}`
          );
        }
        clearBrowseLock();
      }

      if (telemetry.pose === "pinch") {
        if (!activeLock) {
          if (experienceState.highlightedEntryId) {
            browsePinchCycleRef.current = {
              lockedEntryId: experienceState.highlightedEntryId,
              baselinePinchDistance: telemetry.pinchDistance ?? 0,
              lockStartedAt: telemetry.at,
              openedInCycle: false
            };
            setLockedEntryId(experienceState.highlightedEntryId);
            setGestureTriggerMessage("已锁定当前星体，继续捏住并快速张开可打开内容。");
            appendRuntimeLog(
              "gesture",
              "browse_lock_started",
              "info",
              `entryId=${experienceState.highlightedEntryId}`
            );
          } else {
            appendRuntimeLog(
              "gesture",
              "browse_lock_ignored",
              "warn",
              "reason=no-highlighted-entry"
            );
          }
        } else if (!activeLock.openedInCycle) {
          const pinchDistance = telemetry.pinchDistance ?? 0;
          const spreadDelta = pinchDistance - activeLock.baselinePinchDistance;
          const elapsed = telemetry.at - activeLock.lockStartedAt;

          if (spreadDelta >= 0.05 && elapsed <= 900) {
            dispatch({ type: "artifact-highlighted", entryId: activeLock.lockedEntryId });
            dispatch({ type: "artifact-opened" });
            activeLock.openedInCycle = true;
            setGestureTriggerMessage("已打开当前锁定内容。");
            appendRuntimeLog(
              "gesture",
              "browse_lock_opened",
              "info",
              `entryId=${activeLock.lockedEntryId}; spread=${spreadDelta.toFixed(4)}`
            );
            setLockedEntryId(null);
          }
        }
      }
    }

    const poseChanged = previous?.pose !== telemetry.pose;
    if (!poseChanged) {
      return;
    }

    if (telemetry.pose === "phone-hand") {
      if (experienceState.mode !== "input-listening") {
        startVoiceInput();
      } else {
        setGestureTriggerMessage("录音中请使用点赞继续下一步。");
        appendRuntimeLog("gesture", "phone_hand_ignored", "warn", "reason=already-listening");
      }
      return;
    }

    if (telemetry.pose === "thumbs-up") {
      if (experienceState.mode === "input-listening") {
        continueFromInput("gesture");
        return;
      }
      if (isSelectionGestureLocked()) {
        setGestureTriggerMessage("已进入目标选择，请等待 3 秒后再用手势确认。");
        appendRuntimeLog("gesture", "thumbs_up_ignored", "warn", "reason=selection-lock");
        return;
      }
      if (
        experienceState.mode === "type-selection" ||
        experienceState.mode === "target-preview"
      ) {
        finalizeSelectedTarget("gesture");
      }
      return;
    }

    if (telemetry.pose === "fist" && experienceState.mode === "opened") {
      dispatch({ type: "artifact-closed" });
      clearBrowseLock();
      setGestureTriggerMessage("已关闭当前展开内容。");
      appendRuntimeLog("gesture", "fist_received", "info", "artifact=close");
    }
  };

  const handlePinchDetected = () => {
    if (isBrowseLikeMode(experienceState.mode)) {
      appendRuntimeLog(
        "gesture",
        "pinch_signal_ignored",
        "info",
        "mode=browsing; handled=telemetry-lock-cycle"
      );
      return;
    }

    if (
      experienceState.mode !== "type-selection" &&
      experienceState.mode !== "target-preview"
    ) {
      appendRuntimeLog("gesture", "pinch_signal_ignored", "warn", `mode=${experienceState.mode}`);
      return;
    }
    if (isSelectionGestureLocked()) {
      setGestureTriggerMessage("已进入目标选择，请等待 3 秒后再用捏合选择。");
      appendRuntimeLog("gesture", "pinch_signal_ignored", "warn", "reason=selection-lock");
      return;
    }
    appendRuntimeLog("gesture", "pinch_signal_received", "info", "target=selection-by-position");
  };

  return (
    <div className="app-shell" data-testid="app-shell">
      <div className="app-shell__layer">
        <header className="app-shell__header">
          <p className="app-shell__label">时间胶囊银河</p>
          <h1 className="app-shell__title">龙虾记忆胶囊</h1>
          <p className="app-shell__subtitle">
            一个页面里完成输入、选择、生成和浏览。
          </p>
          <div className="app-shell__toolbar">
            <button type="button" onClick={() => setSettingsOpen(true)}>
              设置
            </button>
          </div>
        </header>

        <section className="app-shell__screen" data-testid="screen-section-stage">
          <div className="create-studio" data-testid="screen-stage">
            <div className="create-studio__hero">
              <div className="create-studio__intro">
                <p className="app-shell__screen-title">写下今天，点亮一颗星</p>
                <p className="app-shell__screen-description">
                  用打电话手势开始输入，用点赞继续下一步，用捏合选择目标。
                </p>
              </div>
              <div className="create-studio__summary" data-testid="debug-summary">
                <div className="create-studio__summary-card">
                  <span>舞台</span>
                  <strong>{modeLabelMap[experienceState.mode]}</strong>
                </div>
                <div className="create-studio__summary-card">
                  <span>当前目标</span>
                  <strong>{selectedTarget === "future-comet" ? "未来流星" : "日记星"}</strong>
                </div>
              </div>
            </div>

            <GalaxyView
              {...({ lockedEntryId } as any)}
              draftText={draftTranscript}
              entries={entries}
              showOnboarding={entries.length === 0}
              gestureStatus={gestureStatus}
              gestureTelemetry={gestureTelemetry}
              mode={experienceState.mode}
              selectedTarget={selectedTarget}
              openedEntryId={experienceState.openedEntryId}
              voiceState={voiceDiagnostics?.sessionState ?? "idle"}
              onTargetHover={(target) => {
                dispatch({ type: "target-hovered", target });
                setGestureTriggerMessage(
                  target === "future-comet" ? "当前目标：未来流星。" : "当前目标：日记星。"
                );
                appendRuntimeLog("galaxy", "target_hovered", "info", `target=${target}`);
              }}
              onHighlightedEntryChange={(entryId) => {
                dispatch({ type: "artifact-highlighted", entryId });
                if (entryId) {
                  appendRuntimeLog("galaxy", "artifact_highlighted", "info", `entryId=${entryId}`);
                }
              }}
              onEntrySelect={(entry) => {
                dispatch({ type: "artifact-highlighted", entryId: entry.id });
                appendRuntimeLog("galaxy", "artifact_highlighted", "info", `entryId=${entry.id}`);
              }}
            />

            <div className="create-studio__grid">
              <section className="create-studio__panel">
                <RecordView
                  controlSignal={voiceControlSignal}
                  onDraftChange={(value) => dispatch({ type: "draft-updated", value })}
                  showDiagnostics={showVoiceDiagnostics}
                  onDiagnosticsChange={setVoiceDiagnostics}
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
                    dispatch({ type: "draft-updated", value });
                    dispatch({ type: "voice-stopped" });
                    setGestureTriggerMessage("已接收输入，请选择生成目标。");
                    appendRuntimeLog("voice", "manual_stage_continue", "info", `length=${value.trim().length}`);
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
                  showDiagnostics={showGestureDiagnostics}
                  onStatusChange={(status, detail) => {
                    const nextStatus =
                      status === "ready"
                        ? "手势识别已独立就绪，可直接控制银河舞台。"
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
                  onPinchDetected={handlePinchDetected}
                />
                {gestureTriggerMessage && (
                  <div className="create-studio__event-banner" data-testid="gesture-trigger-banner">
                    {gestureTriggerMessage}
                  </div>
                )}
              </section>
            </div>
          </div>
        </section>
        {debugVisible && (
          <GestureDebugPanel
            telemetry={gestureTelemetry}
            logs={[]}
            onClose={() => setDebugVisible(false)}
          />
        )}
        {settingsOpen && (
          <>
            <button
              type="button"
              aria-label="关闭设置"
              className="settings-drawer__backdrop"
              onClick={() => setSettingsOpen(false)}
            />
            <aside className="settings-drawer" data-testid="settings-drawer">
              <div className="settings-drawer__header">
                <div>
                  <p className="settings-drawer__eyebrow">调试与显示</p>
                  <h3>设置窗口</h3>
                </div>
                <button type="button" onClick={() => setSettingsOpen(false)}>
                  关闭
                </button>
              </div>

              <section className="settings-drawer__section">
                <div className="settings-drawer__section-title">
                  <h4>语音调试</h4>
                  <label className="settings-drawer__toggle">
                    <input
                      type="checkbox"
                      checked={showVoiceDiagnostics}
                      onChange={(event) => setShowVoiceDiagnostics(event.target.checked)}
                    />
                    <span>显示详细信息</span>
                  </label>
                </div>
                <p>控制主页面是否展示语音调试区。</p>
              </section>

              <section className="settings-drawer__section">
                <div className="settings-drawer__section-title">
                  <h4>手势调试</h4>
                  <div className="settings-drawer__inline-actions">
                    <label className="settings-drawer__toggle">
                      <input
                        type="checkbox"
                        checked={showGestureDiagnostics}
                        onChange={(event) => setShowGestureDiagnostics(event.target.checked)}
                      />
                      <span>显示详细信息</span>
                    </label>
                    <label className="settings-drawer__toggle">
                      <input
                        type="checkbox"
                        checked={debugVisible}
                        onChange={(event) => setDebugVisible(event.target.checked)}
                      />
                      <span>悬浮骨架调试</span>
                    </label>
                  </div>
                </div>
                <p>控制主页面是否展示手势状态与诊断摘要。</p>
              </section>

              <section className="settings-drawer__section">
                <div className="settings-drawer__section-title">
                  <h4>运行日志</h4>
                  <label className="settings-drawer__toggle">
                    <input
                      type="checkbox"
                      checked={showRuntimeLogs}
                      onChange={(event) => setShowRuntimeLogs(event.target.checked)}
                    />
                    <span>显示日志列表</span>
                  </label>
                </div>
                <p>已记录 {runtimeLogs.length} 条日志。</p>
                {showRuntimeLogs && (
                  <RuntimeLogPanel
                    variant="drawer"
                    logs={runtimeLogs}
                    onClose={() => setShowRuntimeLogs(false)}
                    onClear={() => setRuntimeLogs([])}
                  />
                )}
              </section>
            </aside>
          </>
        )}
        {isSealing && (
          <footer className="app-shell__hint">正在把文字收拢为新的星体...</footer>
        )}
      </div>
    </div>
  );
}
