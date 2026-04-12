import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect, useState } from "react";
import { AppShell } from "./AppShell";
import type { MemoryEntry } from "../domain/memoryEntry";
import type { VoiceDiagnosticsSnapshot } from "../features/record/RecordView";

vi.mock("../features/galaxy/GalaxyView", () => ({
  GalaxyView: ({
    entries,
    draftText,
    mode,
    selectedTarget,
    openedEntryId,
    lockedEntryId,
    onTargetHover,
    onHighlightedEntryChange
  }: {
    entries: MemoryEntry[];
    draftText?: string;
    mode?: "idle" | "input-listening" | "type-selection" | "target-preview" | "transforming" | "browsing" | "opened";
    selectedTarget?: "diary-star" | "future-comet";
    openedEntryId?: string | null;
    lockedEntryId?: string | null;
    onTargetHover?: (target: "diary-star" | "future-comet") => void;
    onHighlightedEntryChange?: (entryId: string | null) => void;
  }) => {
    const lockedLabelMap: Record<string, { title: string; time: string }> = {
      alpha: { title: "Mock Alpha", time: "2026-05-01T00:00:00.000Z" },
      beta: { title: "Mock Beta", time: "2026-06-01T00:00:00.000Z" }
    };
    const lockedEntry =
      (lockedEntryId &&
        entries.find((entry) => entry.id === lockedEntryId)?.reopenAt && {
          title: entries.find((entry) => entry.id === lockedEntryId)?.memoryTitle ?? lockedEntryId,
          time: entries.find((entry) => entry.id === lockedEntryId)?.reopenAt ?? "no-time"
        }) ||
      (lockedEntryId ? lockedLabelMap[lockedEntryId] : null);

    return (
      <div data-testid="screen-galaxy">
        <div data-testid="galaxy-entry-count">{entries.length}</div>
        {entries[0] ? (
          <div data-testid="galaxy-latest-entry">
            {entries[0].artifactKind}:{entries[0].rawTranscript}
          </div>
        ) : null}
        {draftText ? <div data-testid="galaxy-draft">{draftText}</div> : null}
        {(mode === "type-selection" || mode === "target-preview" || mode === "transforming") && (
          <div data-testid="galaxy-selection-targets">
            <button
              type="button"
              data-testid="selection-target-diary-star"
              aria-pressed={selectedTarget === "diary-star"}
              onClick={() => onTargetHover?.("diary-star")}
            >
              日记星
            </button>
            <button
              type="button"
              data-testid="selection-target-future-comet"
              aria-pressed={selectedTarget === "future-comet"}
              onClick={() => onTargetHover?.("future-comet")}
            >
              未来流星
            </button>
          </div>
        )}
        <button type="button" onClick={() => onHighlightedEntryChange?.("alpha")}>
          模拟高亮 Alpha
        </button>
        <button type="button" onClick={() => onHighlightedEntryChange?.("beta")}>
          模拟高亮 Beta
        </button>
        {lockedEntry ? (
          <div data-testid="galaxy-locked-label">
            {lockedEntry.title}
            {" | "}
            {lockedEntry.time}
          </div>
        ) : null}
        {openedEntryId ? <div data-testid="galaxy-opened-artifact">{openedEntryId}</div> : null}
      </div>
    );
  }
}));

vi.mock("../features/seal/gesture/GestureDebugPanel", () => ({
  GestureDebugPanel: () => <div data-testid="gesture-debug-panel" />
}));

vi.mock("./RuntimeLogPanel", () => ({
  RuntimeLogPanel: ({ variant }: { variant?: "floating" | "drawer" }) => (
    <div data-testid={variant === "drawer" ? "runtime-log-panel-drawer" : "runtime-log-panel"} />
  )
}));

vi.mock("../services/extraction/extractMemory", () => ({
  extractMemoryFromTranscript: vi.fn(async (transcript: string) => ({
    memoryTitle: transcript,
    emotionTag: "calm",
    futureMessage: transcript
  }))
}));

vi.mock("../features/record/RecordView", () => ({
  RecordView: ({
    controlSignal,
    onSubmit,
    onDiagnosticsChange,
    onDraftChange,
    showDiagnostics
  }: {
    controlSignal?: { action: "start" | "stop"; nonce: number } | null;
    onSubmit: (value: string) => void;
    onDiagnosticsChange?: (snapshot: VoiceDiagnosticsSnapshot) => void;
    onDraftChange?: (value: string) => void;
    showDiagnostics?: boolean;
  }) => {
    const [value, setValue] = useState("");

    useEffect(() => {
      if (controlSignal?.action === "start") {
        onDiagnosticsChange?.({
          speechSupported: true,
          listeningLabel: "监听中",
          sessionState: "listening",
          recognitionLanguage: "zh-CN",
          micPermission: "granted",
          micVizStatus: "实时语音输入",
          audioLevelPercent: 0,
          recognizedChunks: 0,
          resultReceptionStatus: "waiting",
          resultWaitSeconds: 0,
          resultWaitHint: "等待识别结果",
          lastChunk: "",
          lastVoiceError: "暂无",
          lastVoiceEndReason: "暂无",
          lastVoiceEventAt: Date.now(),
          speechTestMessage: "未测试",
          voiceStatus: "正在聆听，请开始说话。"
        });
      }

      if (controlSignal?.action === "stop") {
        onDiagnosticsChange?.({
          speechSupported: true,
          listeningLabel: "未监听",
          sessionState: "ended",
          recognitionLanguage: "zh-CN",
          micPermission: "granted",
          micVizStatus: "请使用说话测试",
          audioLevelPercent: 0,
          recognizedChunks: 0,
          resultReceptionStatus: "none",
          resultWaitSeconds: 0,
          resultWaitHint: "已停止等待识别结果",
          lastChunk: "",
          lastVoiceError: "暂无",
          lastVoiceEndReason: "gesture-stop",
          lastVoiceEventAt: Date.now(),
          speechTestMessage: "未测试",
          voiceStatus: "语音监听已停止。"
        });
      }
    }, [controlSignal, onDiagnosticsChange]);

    return (
      <section data-testid="screen-record">
        <label htmlFor="diary-input">今日记忆</label>
        <input
          id="diary-input"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            onDraftChange?.(event.target.value);
          }}
        />
        <button type="button" onClick={() => onSubmit(value || "A bright new memory")}>
          继续
        </button>
        {showDiagnostics && <div data-testid="voice-diagnostics">voice diagnostics</div>}
        <div data-testid="record-control-signal">{controlSignal?.action ?? "none"}</div>
      </section>
    );
  }
}));

let telemetryTick = 0;

function nextTelemetryAt() {
  telemetryTick += 1;
  return 1_000 + telemetryTick * 100;
}

vi.mock("../features/seal/GestureShowcase", () => ({
  GestureShowcase: ({
    onPinchDetected,
    onTelemetry,
    showDiagnostics,
    onDiagnosticsChange
  }: {
    onPinchDetected?: () => void;
    onTelemetry?: (telemetry: {
      source: "mediapipe";
      state: "tracking";
      pose?:
        | "unknown"
        | "pinch"
        | "thumbs-up"
        | "open-palm"
        | "v-sign"
        | "pointing"
        | "phone-hand"
        | "fist";
      pinchDistance?: number;
      detail?: string;
      landmarks?: Array<{ x: number; y: number }>;
      at: number;
    }) => void;
    showDiagnostics?: boolean;
    onDiagnosticsChange?: (snapshot: {
      enabled: boolean;
      status: string;
      poseLabel: string;
      telemetrySummary: string;
      detail: string;
      landmarkCount: number;
    }) => void;
  }) => {
    useEffect(() => {
      onDiagnosticsChange?.({
        enabled: true,
        status: "摄像头已就绪，正在独立展示手势识别状态。",
        poseLabel: "未知",
        telemetrySummary: "等待第一帧手势数据。",
        detail: "暂无",
        landmarkCount: 0
      });
    }, [onDiagnosticsChange]);

    const emitTelemetry = (telemetry: {
      pose:
        | "unknown"
        | "pinch"
        | "thumbs-up"
        | "open-palm"
        | "v-sign"
        | "pointing"
        | "phone-hand"
        | "fist";
      pinchDistance?: number;
      detail?: string;
      landmarks?: Array<{ x: number; y: number }>;
    }) => {
      onTelemetry?.({
        source: "mediapipe",
        state: "tracking",
        pose: telemetry.pose,
        pinchDistance: telemetry.pinchDistance,
        detail: telemetry.detail,
        landmarks: telemetry.landmarks ?? [{ x: 0.2, y: 0.2 }],
        at: nextTelemetryAt()
      });
    };

    const emitMomentaryGesture = (
      pose:
        | "unknown"
        | "pinch"
        | "thumbs-up"
        | "open-palm"
        | "v-sign"
        | "pointing"
        | "phone-hand"
        | "fist"
    ) => {
      emitTelemetry({
        pose,
        pinchDistance: 0.12,
        detail: `mock-${pose}`
      });
      emitTelemetry({
        pose: "unknown",
        pinchDistance: 0.2,
        detail: "mock-reset"
      });
    };

    return (
      <section data-testid="gesture-showcase">
        <button type="button" onClick={() => emitMomentaryGesture("phone-hand")}>
          模拟打电话
        </button>
        <button type="button" onClick={() => onPinchDetected?.()}>
          模拟捏合
        </button>
        <button type="button" onClick={() => emitMomentaryGesture("thumbs-up")}>
          模拟点赞
        </button>
        <button
          type="button"
          onClick={() =>
            emitTelemetry({
              pose: "pinch",
              pinchDistance: 0.03,
              detail: "mock-browse-pinch-lock"
            })
          }
        >
          模拟捏住锁定
        </button>
        <button
          type="button"
          onClick={() =>
            emitTelemetry({
              pose: "pinch",
              pinchDistance: 0.11,
              detail: "mock-browse-pinch-spread"
            })
          }
        >
          模拟捏开打开
        </button>
        <button
          type="button"
          onClick={() =>
            emitTelemetry({
              pose: "unknown",
              pinchDistance: 0.08,
              detail: "mock-browse-pinch-release"
            })
          }
        >
          模拟松开捏合
        </button>
        {showDiagnostics && <div data-testid="gesture-diagnostics">gesture diagnostics</div>}
      </section>
    );
  }
}));

describe("AppShell", () => {
  it("renders the single-stage galaxy composition", () => {
    render(<AppShell />);

    expect(screen.getByText("时间胶囊银河")).toBeInTheDocument();
    expect(screen.getByTestId("screen-stage")).toBeInTheDocument();
    expect(screen.getByTestId("screen-record")).toBeInTheDocument();
    expect(screen.getByTestId("gesture-showcase")).toBeInTheDocument();
    expect(screen.getByTestId("screen-galaxy")).toBeInTheDocument();
    expect(screen.getByTestId("debug-summary")).toHaveTextContent("待机");
    expect(screen.getByTestId("voice-control-banner")).toHaveTextContent("录音状态： 空闲");
    expect(screen.getByTestId("voice-diagnostics")).toBeInTheDocument();
    expect(screen.queryByTestId("refine-view")).not.toBeInTheDocument();
  });

  it("opens settings drawer and shows runtime logs there", () => {
    render(<AppShell />);

    expect(screen.queryByTestId("settings-drawer")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "设置" }));
    expect(screen.getByTestId("settings-drawer")).toBeInTheDocument();
    expect(screen.getByTestId("runtime-log-panel-drawer")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "关闭设置" }));
    expect(screen.queryByTestId("settings-drawer")).not.toBeInTheDocument();
  });

  it("toggles voice diagnostics from settings without moving the block", () => {
    render(<AppShell />);

    expect(screen.getByTestId("voice-diagnostics")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "设置" }));
    fireEvent.click(screen.getAllByRole("checkbox", { name: "显示详细信息" })[0]);
    expect(screen.queryByTestId("voice-diagnostics")).not.toBeInTheDocument();
  });

  it("stays on the galaxy stage after phone-hand start and thumbs-up continue, then shows target selection", () => {
    render(<AppShell />);

    fireEvent.change(screen.getByLabelText("今日记忆"), {
      target: { value: "Tonight felt softer than usual" }
    });
    fireEvent.click(screen.getByRole("button", { name: "模拟打电话" }));
    expect(screen.getByTestId("voice-control-banner")).toHaveTextContent("录音状态： 录音开始");
    expect(screen.getByTestId("record-control-signal")).toHaveTextContent("start");

    fireEvent.click(screen.getByRole("button", { name: "模拟点赞" }));
    expect(screen.getByTestId("voice-control-banner")).toHaveTextContent("录音状态： 录音结束");
    expect(screen.getByTestId("galaxy-selection-targets")).toBeInTheDocument();
    expect(screen.getByTestId("gesture-trigger-banner")).toHaveTextContent("已识别点赞，结束输入。3 秒后可选择目标。");
    expect(screen.queryByTestId("refine-view")).not.toBeInTheDocument();
  });

  it("updates the selected target when the galaxy stage reports a hovered target", () => {
    render(<AppShell />);

    fireEvent.change(screen.getByLabelText("今日记忆"), {
      target: { value: "Switch target" }
    });
    fireEvent.click(screen.getByRole("button", { name: "继续" }));

    expect(screen.getByTestId("selection-target-diary-star")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("selection-target-future-comet")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("gesture-trigger-banner")).toHaveTextContent("已接收输入，请选择生成目标。");

    fireEvent.click(screen.getByTestId("selection-target-future-comet"));
    expect(screen.getByTestId("selection-target-diary-star")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("selection-target-future-comet")).toHaveAttribute("aria-pressed", "true");
  });

  it("creates a future-comet entry when thumbs-up confirms the selected target", async () => {
    render(<AppShell />);

    fireEvent.change(screen.getByLabelText("今日记忆"), {
      target: { value: "Write this to my future self" }
    });
    fireEvent.click(screen.getByRole("button", { name: "继续" }));

    await waitFor(() => {
      expect(screen.getByTestId("galaxy-selection-targets")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("selection-target-future-comet"));
    fireEvent.click(screen.getByRole("button", { name: "模拟点赞" }));

    await waitFor(() => {
      expect(screen.getByTestId("galaxy-latest-entry")).toHaveTextContent(
        "future-comet:Write this to my future self"
      );
    });
    expect(screen.getByTestId("gesture-trigger-banner")).toHaveTextContent("内容已化作未来流星。");
  });

  it("locks selection gestures for 3 seconds after thumbs-up continues from input", async () => {
    vi.useFakeTimers();
    try {
      render(<AppShell />);

      fireEvent.change(screen.getByLabelText("今日记忆"), {
        target: { value: "Lock test memory" }
      });
      fireEvent.click(screen.getByRole("button", { name: "模拟打电话" }));
      fireEvent.click(screen.getByRole("button", { name: "模拟点赞" }));

      expect(screen.getByTestId("gesture-trigger-banner")).toHaveTextContent(
        "已识别点赞，结束输入。3 秒后可选择目标。"
      );

      fireEvent.click(screen.getByTestId("selection-target-future-comet"));
      fireEvent.click(screen.getByRole("button", { name: "模拟点赞" }));

      expect(screen.queryByTestId("galaxy-latest-entry")).toBeNull();
      expect(screen.getByTestId("gesture-trigger-banner")).toHaveTextContent(
        "已进入目标选择，请等待 3 秒后再用手势确认。"
      );

      vi.advanceTimersByTime(3000);
      fireEvent.click(screen.getByRole("button", { name: "模拟点赞" }));
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(screen.getByTestId("galaxy-latest-entry")).toHaveTextContent(
        "future-comet:Lock test memory"
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("locks the highlighted artifact on browse pinch without opening it immediately", () => {
    render(<AppShell />);

    fireEvent.click(screen.getByRole("button", { name: "模拟高亮 Alpha" }));
    fireEvent.click(screen.getByRole("button", { name: "模拟捏住锁定" }));

    expect(screen.queryByTestId("galaxy-opened-artifact")).not.toBeInTheDocument();
    expect(screen.getByTestId("galaxy-locked-label")).toHaveTextContent("Mock Alpha");
  });

  it("opens only when pinch distance expands quickly during the same pinch cycle", async () => {
    render(<AppShell />);

    fireEvent.click(screen.getByRole("button", { name: "模拟高亮 Alpha" }));
    fireEvent.click(screen.getByRole("button", { name: "模拟捏住锁定" }));
    fireEvent.click(screen.getByRole("button", { name: "模拟捏开打开" }));

    await waitFor(() => {
      expect(screen.getByTestId("galaxy-opened-artifact")).toHaveTextContent("alpha");
    });
  });

  it("cancels the lock when pinch is released before spread-open", () => {
    render(<AppShell />);

    fireEvent.click(screen.getByRole("button", { name: "模拟高亮 Alpha" }));
    fireEvent.click(screen.getByRole("button", { name: "模拟捏住锁定" }));
    expect(screen.getByTestId("galaxy-locked-label")).toHaveTextContent("Mock Alpha");

    fireEvent.click(screen.getByRole("button", { name: "模拟松开捏合" }));

    expect(screen.queryByTestId("galaxy-locked-label")).not.toBeInTheDocument();
    expect(screen.queryByTestId("galaxy-opened-artifact")).not.toBeInTheDocument();
  });
});
