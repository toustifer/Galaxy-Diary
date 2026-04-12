import { useEffect, useMemo, useRef, useState } from "react";
import type { ArtifactKind, MemoryEntry } from "../../domain/memoryEntry";
import {
  GALAXY_STAGE_HEIGHT,
  GALAXY_STAGE_WIDTH,
  mapEntriesToStars
} from "./layout";
import { TimelineReplay } from "./TimelineReplay";
import { ThreeGalaxyStage } from "./ThreeGalaxyStage";
import {
  acquireCameraStream,
  releaseCameraStream,
  supportsCameraAccess
} from "../seal/gesture/cameraStream";
import type { GestureTelemetry } from "../seal/gesture/gestureEngine";
import { formatPoseTrackingLabel } from "../seal/gesture/poseLabel";
import type { GalaxyMode } from "./experienceFlow";

type GalaxyViewProps = {
  entries: MemoryEntry[];
  onEntrySelect?: (entry: MemoryEntry) => void;
  onHighlightedEntryChange?: (entryId: string | null) => void;
  onTargetHover?: (target: ArtifactKind) => void;
  onCreateFirstDiary?: () => void;
  onArmGesture?: () => void;
  showOnboarding?: boolean;
  gestureStatus?: string;
  gestureTelemetry?: GestureTelemetry | null;
  draftText?: string;
  mode?: GalaxyMode;
  selectedTarget?: ArtifactKind;
  lockedEntryId?: string | null;
  openedEntryId?: string | null;
  voiceState?: "idle" | "starting" | "listening" | "stopping" | "ended" | "error";
};

const emotionLabelMap: Record<string, string> = {
  "tired-but-warm": "疲惫但温暖",
  warm: "温暖",
  calm: "平静",
  reflective: "反思",
  mixed: "复杂"
};

const draftPlacements = ["north", "west", "east", "south"] as const;

function splitDraftText(draftText: string): string[] {
  const normalized = draftText.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const punctuationSplit = normalized
    .split(/(?<=[，。！？；,.!?;])/)
    .map((part) => part.trim())
    .filter(Boolean);

  const baseSegments = punctuationSplit.length > 0 ? punctuationSplit : [normalized];
  const collapsedSegments = baseSegments.flatMap((segment) => {
    if (segment.length <= 18) return [segment];
    const parts = segment.match(/.{1,18}/g);
    return parts?.map((part) => part.trim()).filter(Boolean) ?? [segment];
  });

  return collapsedSegments.slice(0, 4);
}

function formatLockedLabelTime(iso: string): string {
  const date = new Date(iso);
  const year = date.getUTCFullYear();
  const month = `${date.getUTCMonth() + 1}`.padStart(2, "0");
  const day = `${date.getUTCDate()}`.padStart(2, "0");
  const hours = `${date.getUTCHours()}`.padStart(2, "0");
  const minutes = `${date.getUTCMinutes()}`.padStart(2, "0");
  return `${year}/${month}/${day} ${hours}:${minutes}`;
}

function getPalmCentroidPercent(telemetry: GestureTelemetry | null): { left: number; top: number } | null {
  if (!telemetry?.landmarks?.length || telemetry.state === "no-hand") {
    return null;
  }

  const palmIndexes = [0, 5, 9, 13, 17];
  const points = palmIndexes
    .map((index) => telemetry.landmarks?.[index])
    .filter((point): point is NonNullable<GestureTelemetry["landmarks"]>[number] => Boolean(point));

  if (!points.length) {
    return null;
  }

  const averageX = points.reduce((sum, point) => sum + point.x, 0) / points.length;
  const averageY = points.reduce((sum, point) => sum + point.y, 0) / points.length;

  return {
    left: (1 - averageX) * 100,
    top: averageY * 100
  };
}

export function GalaxyView({
  entries,
  onEntrySelect,
  onHighlightedEntryChange,
  onTargetHover,
  onCreateFirstDiary,
  onArmGesture,
  showOnboarding = false,
  gestureStatus = "在同一页面里独立测试手势识别与日记输入。",
  gestureTelemetry = null,
  draftText = "",
  mode = "browsing",
  selectedTarget = "diary-star",
  lockedEntryId = null,
  openedEntryId = null,
  voiceState = "idle"
}: GalaxyViewProps) {
  const stars = useMemo(() => mapEntriesToStars(entries), [entries]);
  const [activeId, setActiveId] = useState<string | null>(stars[0]?.id ?? null);
  const hasDraftText = draftText.trim().length > 0;
  const draftSegments = useMemo(() => splitDraftText(draftText), [draftText]);
  const isVoiceActive = voiceState === "starting" || voiceState === "listening" || voiceState === "stopping";
  const [cameraState, setCameraState] = useState<"pending" | "live" | "blocked" | "unsupported">("pending");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const voiceBadgeText =
    voiceState === "listening"
      ? "正在聆听"
      : voiceState === "starting"
        ? "语音启动中"
        : voiceState === "stopping"
          ? "正在结束语音"
          : null;

  useEffect(() => {
    if (!activeId && stars.length) {
      setActiveId(stars[0].id);
    }
    if (activeId && !stars.some((star) => star.id === activeId)) {
      setActiveId(stars[0]?.id ?? null);
    }
  }, [stars, activeId]);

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

  useEffect(() => {
    if (mode !== "browsing" || gestureTelemetry?.pose !== "pointing" || !gestureTelemetry.landmarks?.[8]) {
      onHighlightedEntryChange?.(null);
      return;
    }

    const fingertip = gestureTelemetry.landmarks[8];
    const mirroredFingertipX = 1 - fingertip.x;
    const nearest = stars
      .map((star) => ({
        id: star.id,
        distance: Math.hypot(
          star.x / GALAXY_STAGE_WIDTH - mirroredFingertipX,
          star.y / GALAXY_STAGE_HEIGHT - fingertip.y
        )
      }))
      .sort((a, b) => a.distance - b.distance)[0];

    const nextId = nearest && nearest.distance < 0.18 ? nearest.id : null;
    if (nextId) {
      setActiveId(nextId);
    }
    onHighlightedEntryChange?.(nextId);
  }, [gestureTelemetry, mode, onHighlightedEntryChange, stars]);

  const activeStar = stars.find((star) => star.id === activeId) ?? null;
  const lockedStar =
    mode !== "opened" ? stars.find((star) => star.id === lockedEntryId) ?? null : null;
  const openedStar = stars.find((star) => star.id === openedEntryId) ?? null;
  const handPoseLabelPosition = getPalmCentroidPercent(gestureTelemetry);
  const handPoseLabelText = handPoseLabelPosition
    ? formatPoseTrackingLabel(gestureTelemetry?.pose)
    : null;
  const stageTargetSelectionVisible =
    mode === "type-selection" || mode === "target-preview" || mode === "transforming";

  useEffect(() => {
    if (!stageTargetSelectionVisible || gestureTelemetry?.pose !== "pinch" || !gestureTelemetry.landmarks) {
      return;
    }

    const thumbTip = gestureTelemetry.landmarks[4];
    const indexTip = gestureTelemetry.landmarks[8];
    const pinchCenterX =
      thumbTip && indexTip ? (thumbTip.x + indexTip.x) / 2 : indexTip?.x;

    if (typeof pinchCenterX !== "number") {
      return;
    }

    // The camera layer is mirrored for a selfie-like interaction, so target
    // picking should use the mirrored x position too.
    const mirroredPinchX = 1 - pinchCenterX;
    const centerDeadZone = 0.06;
    let nextTarget: ArtifactKind | null = null;

    if (mirroredPinchX <= 0.5 - centerDeadZone) {
      nextTarget = "diary-star";
    } else if (mirroredPinchX >= 0.5 + centerDeadZone) {
      nextTarget = "future-comet";
    }

    if (!nextTarget || nextTarget === selectedTarget) {
      return;
    }

    onTargetHover?.(nextTarget);
  }, [gestureTelemetry, onTargetHover, selectedTarget, stageTargetSelectionVisible]);

  const handleStarClick = (id: string) => {
    const selected = stars.find((star) => star.id === id);
    if (!selected) return;
    setActiveId(id);
    onEntrySelect?.(entries.find((entry) => entry.id === id) ?? entries[0]!);
  };

  return (
    <section data-testid="screen-galaxy" className="galaxy-view">
      {showOnboarding && (
        <div className="galaxy-view__onboarding" data-testid="gesture-onboarding">
          <h3>创建你的第一篇日记</h3>
          <p>{gestureStatus}</p>
          {(onArmGesture || onCreateFirstDiary) && (
            <div className="galaxy-view__onboarding-actions">
              {onArmGesture && (
                <button type="button" onClick={() => onArmGesture()}>
                  启用摄像头手势
                </button>
              )}
              {onCreateFirstDiary && (
                <button type="button" onClick={() => onCreateFirstDiary()}>
                  先用文本创建
                </button>
              )}
            </div>
          )}
        </div>
      )}
      <div
        className={`galaxy-view__canvas ${hasDraftText ? "galaxy-view__canvas--composing" : ""} ${isVoiceActive ? "galaxy-view__canvas--voice-active" : ""} galaxy-view__canvas--camera-${cameraState}`}
        data-testid="galaxy-canvas"
      >
        <div className="galaxy-view__camera-layer" aria-hidden>
          <video
            ref={videoRef}
            className="galaxy-view__camera-video"
            data-testid="galaxy-camera-video"
            muted
            playsInline
            autoPlay
          />
          <div className="galaxy-view__camera-tint" />
        </div>
        <ThreeGalaxyStage
          artifacts={stars}
          activeArtifactId={activeId}
          lockedArtifactId={lockedEntryId}
          gestureTelemetry={gestureTelemetry}
        />
        {isVoiceActive && <div className="galaxy-view__voice-aura" aria-hidden="true" />}
        {voiceBadgeText && (
          <div className="galaxy-view__voice-badge" data-testid="galaxy-voice-badge">
            <span className="galaxy-view__voice-dot" aria-hidden="true" />
            <span>{voiceBadgeText}</span>
          </div>
        )}
        <div className="galaxy-view__artifact-hit-layer" aria-label="记忆银河">
          {stars.map((star) => (
            <div
              key={star.id}
              data-testid={`artifact-${star.id}`}
              data-kind={star.kind}
              className={`galaxy-view__artifact-hit ${activeId === star.id ? "galaxy-view__artifact-hit--active" : ""}`}
              style={{
                left: `${(star.x / GALAXY_STAGE_WIDTH) * 100}%`,
                top: `${(star.y / GALAXY_STAGE_HEIGHT) * 100}%`
              }}
            >
              <button
                type="button"
                data-testid={`star-${star.id}`}
                className="galaxy-view__artifact-hit-target"
                aria-label={star.title}
                onClick={() => handleStarClick(star.id)}
              />
            </div>
          ))}
        </div>
        {lockedStar && (
          <div
            className="galaxy-view__locked-label"
            data-testid="galaxy-locked-label"
            style={{
              left: `${(lockedStar.x / GALAXY_STAGE_WIDTH) * 100}%`,
              top: `${(lockedStar.y / GALAXY_STAGE_HEIGHT) * 100}%`
            }}
          >
            <strong>{lockedStar.title}</strong>
            <span>{formatLockedLabelTime(lockedStar.reopenAt)}</span>
          </div>
        )}
        {handPoseLabelPosition && handPoseLabelText && (
          <div
            className="galaxy-view__hand-pose-label"
            data-testid="galaxy-hand-pose-label"
            style={{
              left: `${handPoseLabelPosition.left}%`,
              top: `${handPoseLabelPosition.top}%`
            }}
          >
            {handPoseLabelText}
          </div>
        )}
        {stageTargetSelectionVisible && (
          <div className="galaxy-view__selection-targets" data-testid="galaxy-selection-targets">
            <button
              type="button"
              data-testid="selection-target-diary-star"
              data-active={selectedTarget === "diary-star"}
              className="galaxy-view__selection-target galaxy-view__selection-target--diary"
              onClick={() => onTargetHover?.("diary-star")}
            >
              <span className="galaxy-view__selection-label">日记星</span>
              <span className="galaxy-view__selection-copy">留在银河里，静静发光</span>
            </button>
            <button
              type="button"
              data-testid="selection-target-future-comet"
              data-active={selectedTarget === "future-comet"}
              className="galaxy-view__selection-target galaxy-view__selection-target--comet"
              onClick={() => onTargetHover?.("future-comet")}
            >
              <span className="galaxy-view__selection-label">未来流星</span>
              <span className="galaxy-view__selection-copy">飞向未来，等下一次相遇</span>
            </button>
          </div>
        )}
        <div className="galaxy-view__draft-layer" data-testid="galaxy-draft-layer">
          {hasDraftText ? (
            draftSegments.map((segment, index) => (
              <p
                key={`${segment}-${index}`}
                className={`galaxy-view__draft-text galaxy-view__draft-text--${draftPlacements[index]}`}
                data-testid={`galaxy-draft-text-${index}`}
              >
                {segment}
              </p>
            ))
          ) : (
            <p className="galaxy-view__draft-hint" data-testid="galaxy-draft-hint">
              你的文字会像字幕一样漂浮在银河里。
            </p>
          )}
        </div>
        <div className="galaxy-view__detail">
          {activeStar ? (
            <>
              <h3>{activeStar.title}</h3>
              <p className="galaxy-view__emotion">
                情绪：<span>{emotionLabelMap[activeStar.emotion] ?? activeStar.emotion}</span>
              </p>
              <p className="galaxy-view__future">{activeStar.futureMessage}</p>
              <p className="galaxy-view__reopen">
                预计开启：{new Date(activeStar.reopenAt).toLocaleString()}
              </p>
            </>
          ) : (
            <p className="galaxy-view__empty">封存第一条记忆后，这里会点亮第一颗星。</p>
          )}
        </div>
        {openedStar && (
          <div className="galaxy-view__opened-artifact" data-testid="galaxy-opened-artifact">
            <p className="galaxy-view__opened-label">
              {openedStar.kind === "future-comet" ? "未来流星" : "日记星"}
            </p>
            <h3>{openedStar.title}</h3>
            <p className="galaxy-view__opened-transcript">{openedStar.rawTranscript}</p>
            <p className="galaxy-view__future">{openedStar.futureMessage}</p>
            <p className="galaxy-view__reopen">
              预计开启：{new Date(openedStar.reopenAt).toLocaleString()}
            </p>
          </div>
        )}
      </div>
      <TimelineReplay entryCount={stars.length} />
    </section>
  );
}
