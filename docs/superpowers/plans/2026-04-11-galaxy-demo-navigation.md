# Galaxy Demo Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the current diary prototype into one persistent galaxy stage where phone-hand starts input, floating text selects between a left diary star and right future comet, and pointing plus pinch plus fist supports browsing and opening without leaving the stage.

**Architecture:** Introduce a small, testable experience-flow reducer that owns stage mode, target selection, and opened artifact state, then make `AppShell` a thin orchestrator around that reducer. Keep voice and gesture engines decoupled, extend gesture pose detection for `phone-hand` and `fist`, and move stage visuals into `GalaxyView` so the camera, targets, floating text, and opened content all stay in one visual container.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, Testing Library, MediaPipe Tasks Vision, browser SpeechRecognition, browser getUserMedia, three.js

---

## File Structure

- `client/src/features/galaxy/experienceFlow.ts`
  Responsibility: pure state machine and action helpers for `idle`, `input-listening`, `type-selection`, `target-preview`, `transforming`, `browsing`, and `opened`.
- `client/src/features/galaxy/experienceFlow.test.ts`
  Responsibility: reducer-level tests for stage transitions and target confirmation.
- `client/src/domain/memoryEntry.ts`
  Responsibility: persisted memory shape, including new artifact kind metadata.
- `client/src/mocks/seedEntries.ts`
  Responsibility: seed data updated to include static-star and future-comet examples.
- `client/src/features/seal/gesture/classifyHandPose.ts`
  Responsibility: detect `phone-hand` and `fist` in addition to current poses.
- `client/src/features/seal/gesture/classifyHandPose.test.ts`
  Responsibility: deterministic pose tests, including the new phone-hand and fist coverage.
- `client/src/features/seal/GestureShowcase.tsx`
  Responsibility: surface current supported gestures and forward pose telemetry unchanged.
- `client/src/features/seal/SealGesture.test.tsx`
  Responsibility: keep the gesture showcase expectations aligned with the supported gesture set.
- `client/src/app/AppShell.tsx`
  Responsibility: own reducer state, react to voice and gesture events, and persist completed entries without switching to `RefineSealView`.
- `client/src/app/AppShell.test.tsx`
  Responsibility: integration tests for single-stage happy-path behavior.
- `client/src/features/galaxy/layout.ts`
  Responsibility: map `MemoryEntry` items into stage nodes with artifact kind metadata.
- `client/src/features/galaxy/layout.test.ts`
  Responsibility: verify deterministic placement and kind propagation.
- `client/src/features/galaxy/GalaxyView.tsx`
  Responsibility: render the persistent stage, selection targets, opened artifact overlay, derive nearest artifact from pointing telemetry, and keep self-view visible.
- `client/src/features/galaxy/GalaxyView.test.tsx`
  Responsibility: verify targets, overlays, camera persistence, and artifact-specific rendering.
- `client/src/styles/app.css`
  Responsibility: style the side-by-side diary/comet targets and opened-content overlay without reintroducing detached panels.
- `client/src/features/record/RecordView.tsx`
  Responsibility: continue to expose draft updates and explicit start/stop controls, but stop implying a separate refine page.
- `client/src/features/record/RecordView.test.tsx`
  Responsibility: verify control-signal behavior and manual fallback copy after the stage refactor.

### Task 1: Add A Pure Galaxy Experience State Machine

**Files:**
- Create: `client/src/features/galaxy/experienceFlow.ts`
- Create: `client/src/features/galaxy/experienceFlow.test.ts`
- Modify: `client/src/domain/memoryEntry.ts`
- Modify: `client/src/mocks/seedEntries.ts`

- [ ] **Step 1: Write the failing reducer tests**

```ts
import { describe, expect, it } from "vitest";
import {
  createInitialExperienceState,
  reduceExperienceState
} from "./experienceFlow";

describe("experienceFlow", () => {
  it("starts in idle with diary-star as the default target", () => {
    const state = createInitialExperienceState();
    expect(state.mode).toBe("idle");
    expect(state.selectedTarget).toBe("diary-star");
  });

  it("moves from idle to input-listening when phone-hand starts input", () => {
    const next = reduceExperienceState(createInitialExperienceState(), {
      type: "voice-started"
    });
    expect(next.mode).toBe("input-listening");
  });

  it("moves from input-listening to type-selection when input stops with draft text", () => {
    const next = reduceExperienceState(
      {
        ...createInitialExperienceState(),
        mode: "input-listening",
        draftText: "今天晚风很轻"
      },
      { type: "voice-stopped" }
    );
    expect(next.mode).toBe("type-selection");
  });

  it("confirms the selected target and enters transforming", () => {
    const next = reduceExperienceState(
      {
        ...createInitialExperienceState(),
        mode: "target-preview",
        draftText: "留给未来的我",
        selectedTarget: "future-comet"
      },
      { type: "target-confirmed" }
    );
    expect(next.mode).toBe("transforming");
    expect(next.pendingArtifactKind).toBe("future-comet");
  });

  it("opens and closes a highlighted artifact", () => {
    const opened = reduceExperienceState(
      {
        ...createInitialExperienceState(),
        mode: "browsing",
        highlightedEntryId: "seed-1"
      },
      { type: "artifact-opened" }
    );
    expect(opened.mode).toBe("opened");
    expect(opened.openedEntryId).toBe("seed-1");

    const closed = reduceExperienceState(opened, { type: "artifact-closed" });
    expect(closed.mode).toBe("browsing");
    expect(closed.openedEntryId).toBeNull();
  });
});
```

- [ ] **Step 2: Run the reducer test to verify it fails**

Run:

```bash
cd client
npm test -- src/features/galaxy/experienceFlow.test.ts
```

Expected:

```text
FAIL  src/features/galaxy/experienceFlow.test.ts
Error: Failed to resolve import "./experienceFlow"
```

- [ ] **Step 3: Implement the minimal reducer and artifact metadata**

```ts
// client/src/features/galaxy/experienceFlow.ts
export type ArtifactKind = "diary-star" | "future-comet";
export type GalaxyMode =
  | "idle"
  | "input-listening"
  | "type-selection"
  | "target-preview"
  | "transforming"
  | "browsing"
  | "opened";

export type ExperienceState = {
  mode: GalaxyMode;
  draftText: string;
  selectedTarget: ArtifactKind;
  pendingArtifactKind: ArtifactKind | null;
  highlightedEntryId: string | null;
  openedEntryId: string | null;
};

export type ExperienceAction =
  | { type: "draft-updated"; value: string }
  | { type: "voice-started" }
  | { type: "voice-stopped" }
  | { type: "target-hovered"; target: ArtifactKind }
  | { type: "target-confirmed" }
  | { type: "transform-finished" }
  | { type: "artifact-highlighted"; entryId: string | null }
  | { type: "artifact-opened" }
  | { type: "artifact-closed" }
  | { type: "reset-after-submit" };

export function createInitialExperienceState(): ExperienceState {
  return {
    mode: "idle",
    draftText: "",
    selectedTarget: "diary-star",
    pendingArtifactKind: null,
    highlightedEntryId: null,
    openedEntryId: null
  };
}
```

```ts
// client/src/domain/memoryEntry.ts
export type ArtifactKind = "diary-star" | "future-comet";

export type MemoryEntry = {
  id: string;
  artifactKind: ArtifactKind;
  createdAt: string;
  rawTranscript: string;
  memoryTitle: string;
  emotionTag: string;
  futureMessage: string;
  reopenAt: string;
  sealedByGesture: boolean;
};
```

```ts
// client/src/mocks/seedEntries.ts
export const seededEntries: MemoryEntry[] = [
  {
    id: "seed-1",
    artifactKind: "diary-star",
    createdAt: "2026-04-07T07:15:00.000Z",
    rawTranscript: "Morning commute, my neighbor shared his umbrella and we both smiled.",
    memoryTitle: "Shared umbrella start",
    emotionTag: "warm",
    futureMessage: "Future me, small kindnesses are everywhere if you look up.",
    reopenAt: "2026-05-07T07:15:00.000Z",
    sealedByGesture: true
  },
  {
    id: "seed-2",
    artifactKind: "future-comet",
    createdAt: "2026-04-08T21:42:00.000Z",
    rawTranscript: "Got a surprise call from my sister while brewing tea.",
    memoryTitle: "Sister call over tea",
    emotionTag: "calm",
    futureMessage: "Future me, remember this quiet warmth when things are hectic.",
    reopenAt: "2026-06-08T21:42:00.000Z",
    sealedByGesture: true
  }
];
```

- [ ] **Step 4: Run the reducer test again**

Run:

```bash
cd client
npm test -- src/features/galaxy/experienceFlow.test.ts
```

Expected:

```text
PASS  src/features/galaxy/experienceFlow.test.ts
5 passed
```

- [ ] **Step 5: Commit**

```bash
git add client/src/features/galaxy/experienceFlow.ts client/src/features/galaxy/experienceFlow.test.ts client/src/domain/memoryEntry.ts client/src/mocks/seedEntries.ts
git commit -m "feat: add galaxy experience reducer"
```

### Task 2: Expand Gesture Vocabulary For The New Stage Grammar

**Files:**
- Modify: `client/src/features/seal/gesture/classifyHandPose.ts`
- Modify: `client/src/features/seal/gesture/classifyHandPose.test.ts`
- Modify: `client/src/features/seal/GestureShowcase.tsx`
- Modify: `client/src/features/seal/SealGesture.test.tsx`

- [ ] **Step 1: Add failing tests for phone-hand and fist detection**

```ts
it("detects phone-hand when thumb and pinky are extended", () => {
  const landmarks = createLandmarks();
  landmarks[4] = { x: 0.18, y: 0.34 };
  landmarks[3] = { x: 0.28, y: 0.48 };
  landmarks[2] = { x: 0.38, y: 0.58 };
  landmarks[20] = { x: 0.78, y: 0.3 };
  landmarks[18] = { x: 0.7, y: 0.52 };
  landmarks[8] = { x: 0.48, y: 0.76 };
  landmarks[12] = { x: 0.56, y: 0.8 };
  landmarks[16] = { x: 0.64, y: 0.82 };

  expect(classifyHandPose(landmarks, 0.12)).toBe("phone-hand");
});

it("detects fist when all fingers are folded", () => {
  const landmarks = createLandmarks();
  landmarks[8] = { x: 0.48, y: 0.74 };
  landmarks[6] = { x: 0.48, y: 0.62 };
  landmarks[12] = { x: 0.56, y: 0.76 };
  landmarks[10] = { x: 0.56, y: 0.63 };
  landmarks[16] = { x: 0.64, y: 0.78 };
  landmarks[14] = { x: 0.64, y: 0.65 };
  landmarks[20] = { x: 0.72, y: 0.8 };
  landmarks[18] = { x: 0.72, y: 0.66 };

  expect(classifyHandPose(landmarks, 0.11)).toBe("fist");
});
```

```tsx
expect(screen.getByText("当前可控手势：打电话、捏合、点赞、单指、握拳。")).toBeInTheDocument();
```

- [ ] **Step 2: Run the gesture-focused tests to verify they fail**

Run:

```bash
cd client
npm test -- src/features/seal/gesture/classifyHandPose.test.ts src/features/seal/SealGesture.test.tsx
```

Expected:

```text
FAIL  src/features/seal/gesture/classifyHandPose.test.ts
Expected: "phone-hand"
Received: "unknown"
```

- [ ] **Step 3: Implement the new pose cases and update gesture copy**

```ts
// classifyHandPose.ts
export type HandPose =
  | "unknown"
  | "pinch"
  | "thumbs-up"
  | "open-palm"
  | "v-sign"
  | "pointing"
  | "phone-hand"
  | "fist";

const allFolded = !indexExtended && !middleExtended && !ringExtended && !pinkyExtended;

if (thumbExtended && pinkyExtended && !indexExtended && !middleExtended && !ringExtended) {
  return "phone-hand";
}

if (!thumbExtended && allFolded) {
  return "fist";
}
```

```tsx
// GestureShowcase.tsx
function formatPoseLabel(pose?: GestureTelemetry["pose"]): string {
  if (pose === "phone-hand") return "打电话";
  if (pose === "fist") return "握拳";
  if (pose === "pinch") return "捏合";
  if (pose === "thumbs-up") return "竖起拇指";
  if (pose === "pointing") return "单指指向";
  if (pose === "open-palm") return "张开手掌";
  if (pose === "v-sign") return "V 手势";
  return "未知";
}

<p className="gesture-showcase__hint">当前可控手势：打电话、捏合、点赞、单指、握拳。</p>
```

- [ ] **Step 4: Run the gesture-focused tests again**

Run:

```bash
cd client
npm test -- src/features/seal/gesture/classifyHandPose.test.ts src/features/seal/SealGesture.test.tsx
```

Expected:

```text
PASS  src/features/seal/gesture/classifyHandPose.test.ts
PASS  src/features/seal/SealGesture.test.tsx
```

- [ ] **Step 5: Commit**

```bash
git add client/src/features/seal/gesture/classifyHandPose.ts client/src/features/seal/gesture/classifyHandPose.test.ts client/src/features/seal/GestureShowcase.tsx client/src/features/seal/SealGesture.test.tsx
git commit -m "feat: add phone-hand and fist gestures"
```

### Task 3: Refactor AppShell Into The Single-Stage Orchestrator

**Files:**
- Modify: `client/src/app/AppShell.tsx`
- Modify: `client/src/app/AppShell.test.tsx`

- [ ] **Step 1: Rewrite the app shell tests around the new one-stage flow**

```tsx
it("stays on the galaxy stage after voice input stops and shows target selection", () => {
  render(<AppShell />);

  fireEvent.click(screen.getByRole("button", { name: "模拟打电话" }));
  fireEvent.change(screen.getByLabelText("今日记忆"), {
    target: { value: "Tonight felt softer than usual" }
  });
  fireEvent.click(screen.getByRole("button", { name: "模拟打电话" }));

  expect(screen.getByTestId("screen-galaxy")).toBeInTheDocument();
  expect(screen.getByTestId("galaxy-selection-targets")).toBeInTheDocument();
  expect(screen.queryByTestId("refine-view")).not.toBeInTheDocument();
});

it("creates a future-comet entry when thumbs-up confirms the right-side target", () => {
  render(<AppShell />);

  fireEvent.change(screen.getByLabelText("今日记忆"), {
    target: { value: "Write this to my future self" }
  });
  fireEvent.click(screen.getByRole("button", { name: "模拟结束输入" }));
  fireEvent.click(screen.getByRole("button", { name: "模拟靠近未来流星" }));
  fireEvent.click(screen.getByRole("button", { name: "模拟点赞" }));
  fireEvent.click(screen.getByRole("button", { name: "模拟生成完成" }));

  expect(screen.getByTestId("screen-galaxy")).toBeInTheDocument();
  expect(screen.getByText("Write this to my future self")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run the app shell tests to capture failures**

Run:

```bash
cd client
npm test -- src/app/AppShell.test.tsx
```

Expected:

```text
FAIL  src/app/AppShell.test.tsx
Unable to find an element by: [data-testid="galaxy-selection-targets"]
```

- [ ] **Step 3: Implement reducer-driven stage orchestration in AppShell**

```ts
// AppShell.tsx
const [experienceState, dispatch] = useReducer(reduceExperienceState, undefined, createInitialExperienceState);

const handleGestureTelemetry = (telemetry: GestureTelemetry) => {
  setGestureTelemetry(telemetry);

  if (telemetry.pose === "phone-hand" && previousPoseRef.current !== "phone-hand") {
    if (experienceState.mode === "idle" || experienceState.mode === "browsing") {
      setVoiceControlSignal({ action: "start", nonce: Date.now() });
      dispatch({ type: "voice-started" });
    } else if (experienceState.mode === "input-listening") {
      setVoiceControlSignal({ action: "stop", nonce: Date.now() });
      dispatch({ type: "voice-stopped" });
    }
  }

  if (telemetry.pose === "thumbs-up" && previousPoseRef.current !== "thumbs-up" && experienceState.mode === "target-preview") {
    dispatch({ type: "target-confirmed" });
  }

  if (telemetry.pose === "pinch" && experienceState.mode === "browsing") {
    dispatch({ type: "artifact-opened" });
  }

  if (telemetry.pose === "fist" && experienceState.mode === "opened") {
    dispatch({ type: "artifact-closed" });
  }

  previousPoseRef.current = telemetry.pose;
};

const handleHighlightedEntryChange = (entryId: string | null) => {
  dispatch({ type: "artifact-highlighted", entryId });
};
```

```ts
const persistTransformedEntry = async () => {
  const transcript = experienceState.draftText.trim();
  if (!transcript || !experienceState.pendingArtifactKind) return;

  const extraction = await extractMemoryFromTranscript(transcript);
  const entry: MemoryEntry = {
    id: createEntryId(),
    artifactKind: experienceState.pendingArtifactKind,
    createdAt: new Date().toISOString(),
    rawTranscript: transcript,
    memoryTitle: extraction.memoryTitle,
    emotionTag: extraction.emotionTag,
    futureMessage: extraction.futureMessage,
    reopenAt: plusDaysIso(new Date(), 30),
    sealedByGesture: true
  };
  setEntries((prev) => [entry, ...prev]);
  dispatch({ type: "transform-finished" });
};
```

- [ ] **Step 4: Run the app shell tests again**

Run:

```bash
cd client
npm test -- src/app/AppShell.test.tsx
```

Expected:

```text
PASS  src/app/AppShell.test.tsx
```

- [ ] **Step 5: Commit**

```bash
git add client/src/app/AppShell.tsx client/src/app/AppShell.test.tsx
git commit -m "feat: move diary flow onto single galaxy stage"
```

### Task 4: Render Type Selection, Artifact Kinds, And Opened Content Inside GalaxyView

**Files:**
- Modify: `client/src/features/galaxy/layout.ts`
- Modify: `client/src/features/galaxy/layout.test.ts`
- Modify: `client/src/features/galaxy/GalaxyView.tsx`
- Modify: `client/src/features/galaxy/GalaxyView.test.tsx`
- Modify: `client/src/styles/app.css`

- [ ] **Step 1: Add failing tests for target overlays and artifact-kind rendering**

```tsx
it("renders side-by-side targets during type selection", () => {
  render(
    <GalaxyView
      entries={entries as any}
      draftText="留给未来的信"
      mode="type-selection"
      selectedTarget="diary-star"
    />
  );

  expect(screen.getByTestId("galaxy-selection-targets")).toBeInTheDocument();
  expect(screen.getByTestId("selection-target-diary-star")).toHaveAttribute("data-active", "true");
  expect(screen.getByTestId("selection-target-future-comet")).toHaveAttribute("data-active", "false");
});

it("renders a comet node differently from a diary star", () => {
  render(<GalaxyView entries={entries as any} mode="browsing" />);
  expect(screen.getByTestId("artifact-seed-1")).toHaveAttribute("data-kind", "diary-star");
  expect(screen.getByTestId("artifact-seed-2")).toHaveAttribute("data-kind", "future-comet");
});

it("shows opened artifact content without hiding the camera layer", () => {
  render(
    <GalaxyView
      entries={entries as any}
      mode="opened"
      openedEntryId="alpha"
    />
  );

  expect(screen.getByTestId("galaxy-camera-video")).toBeInTheDocument();
  expect(screen.getByTestId("galaxy-opened-artifact")).toBeInTheDocument();
});

it("reports the nearest artifact while pointing", () => {
  const onHighlightedEntryChange = vi.fn();
  render(
    <GalaxyView
      entries={entries as any}
      mode="browsing"
      gestureTelemetry={{
        source: "mediapipe",
        state: "tracking",
        pose: "pointing",
        at: Date.now(),
        landmarks: Array.from({ length: 21 }, () => ({ x: 0.08, y: 0.34 }))
      }}
      onHighlightedEntryChange={onHighlightedEntryChange}
    />
  );

  expect(onHighlightedEntryChange).toHaveBeenCalledWith("alpha");
});
```

- [ ] **Step 2: Run the galaxy view tests to verify they fail**

Run:

```bash
cd client
npm test -- src/features/galaxy/GalaxyView.test.tsx src/features/galaxy/layout.test.ts
```

Expected:

```text
FAIL  src/features/galaxy/GalaxyView.test.tsx
Received element does not have attribute data-kind
```

- [ ] **Step 3: Implement artifact-kind mapping and in-stage overlays**

```ts
// layout.ts
export type StageNode = {
  id: string;
  kind: MemoryEntry["artifactKind"];
  x: number;
  y: number;
  color: string;
  title: string;
  emotion: string;
  futureMessage: string;
  reopenAt: string;
  rawTranscript: string;
};

return {
  id: entry.id,
  kind: entry.artifactKind,
  x,
  y,
  color: colorByEmotion[entry.emotionTag] ?? "#9CA3AF",
  title: entry.memoryTitle,
  emotion: entry.emotionTag,
  futureMessage: entry.futureMessage,
  reopenAt: entry.reopenAt,
  rawTranscript: entry.rawTranscript
};
```

```tsx
// GalaxyView.tsx
type GalaxyViewProps = {
  entries: MemoryEntry[];
  mode?: GalaxyMode;
  selectedTarget?: ArtifactKind;
  openedEntryId?: string | null;
  onTargetHover?: (target: ArtifactKind) => void;
  onHighlightedEntryChange?: (entryId: string | null) => void;
};

{(mode === "type-selection" || mode === "target-preview") && (
  <div className="galaxy-view__selection-targets" data-testid="galaxy-selection-targets">
    <button
      type="button"
      data-testid="selection-target-diary-star"
      data-active={selectedTarget === "diary-star"}
      className="galaxy-view__selection-target galaxy-view__selection-target--diary"
    >
      日记星
    </button>
    <button
      type="button"
      data-testid="selection-target-future-comet"
      data-active={selectedTarget === "future-comet"}
      className="galaxy-view__selection-target galaxy-view__selection-target--comet"
    >
      未来流星
    </button>
  </div>
)}

{nodes.map((node) => (
  <g key={node.id} data-testid={`artifact-${node.id}`} data-kind={node.kind}>
    {node.kind === "future-comet" ? (
      <>
        <line x1={node.x - 18} y1={node.y + 8} x2={node.x} y2={node.y} stroke={node.color} opacity="0.45" />
        <circle cx={node.x} cy={node.y} r={7} fill={node.color} />
      </>
    ) : (
      <circle cx={node.x} cy={node.y} r={8} fill={node.color} />
    )}
  </g>
))}

useEffect(() => {
  if (mode !== "browsing" || gestureTelemetry?.pose !== "pointing" || !gestureTelemetry.landmarks?.[8]) {
    onHighlightedEntryChange?.(null);
    return;
  }

  const fingertip = gestureTelemetry.landmarks[8];
  const nearest = nodes
    .map((node) => ({
      id: node.id,
      distance: Math.hypot(node.x / 760 - fingertip.x, node.y / 360 - fingertip.y)
    }))
    .sort((a, b) => a.distance - b.distance)[0];

  onHighlightedEntryChange?.(nearest?.distance < 0.18 ? nearest.id : null);
}, [gestureTelemetry, mode, nodes, onHighlightedEntryChange]);
```

```css
/* app.css */
.galaxy-view__selection-targets {
  position: absolute;
  inset: auto 48px 36px 48px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  z-index: 4;
}

.galaxy-view__selection-target[data-active="true"] {
  transform: scale(1.06);
  box-shadow: 0 0 32px rgba(252, 211, 77, 0.3);
}

.galaxy-view__opened-artifact {
  position: absolute;
  inset: 16% 12% 14%;
  z-index: 5;
}
```

- [ ] **Step 4: Run the galaxy view tests again**

Run:

```bash
cd client
npm test -- src/features/galaxy/GalaxyView.test.tsx src/features/galaxy/layout.test.ts
```

Expected:

```text
PASS  src/features/galaxy/GalaxyView.test.tsx
PASS  src/features/galaxy/layout.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add client/src/features/galaxy/layout.ts client/src/features/galaxy/layout.test.ts client/src/features/galaxy/GalaxyView.tsx client/src/features/galaxy/GalaxyView.test.tsx client/src/styles/app.css
git commit -m "feat: add galaxy target selection and artifact overlays"
```

### Task 5: Keep RecordView As A Fallback Input Layer And Run Regression Verification

**Files:**
- Modify: `client/src/features/record/RecordView.tsx`
- Modify: `client/src/features/record/RecordView.test.tsx`

- [ ] **Step 1: Update record-view tests to match the one-stage flow**

```tsx
it("keeps draft updates local without forcing refine-page navigation", () => {
  const onSubmit = vi.fn();
  const onDraftChange = vi.fn();
  render(<RecordView onSubmit={onSubmit} onDraftChange={onDraftChange} />);

  fireEvent.change(screen.getByLabelText("日记输入"), {
    target: { value: "今天想慢一点" }
  });

  expect(onDraftChange).toHaveBeenCalledWith("今天想慢一点");
  expect(onSubmit).not.toHaveBeenCalled();
});

it("shows listening copy that matches the galaxy stage", () => {
  render(
    <RecordView
      onSubmit={vi.fn()}
      controlSignal={{ action: "start", nonce: 1 }}
    />
  );

  expect(screen.getByText("正在聆听，请开始说话。")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run the record-view test to verify failures**

Run:

```bash
cd client
npm test -- src/features/record/RecordView.test.tsx
```

Expected:

```text
FAIL  src/features/record/RecordView.test.tsx
Unable to find a label with the text of: 日记输入
```

- [ ] **Step 3: Tighten RecordView copy and fallback controls for the stage flow**

```tsx
// RecordView.tsx
<label htmlFor="record-input">日记输入</label>
<textarea
  id="record-input"
  value={value}
  onChange={(event) => {
    setValue(event.target.value);
    onDraftChange?.(event.target.value);
  }}
/>

<p className="record-view__hint">
  你也可以直接输入，文字会继续漂浮在银河里。
</p>

<button type="button" onClick={() => onSubmit(value)} disabled={!trimmed}>
  使用当前内容继续
</button>
```

- [ ] **Step 4: Run focused regression tests plus build verification**

Run:

```bash
cd client
npm test -- src/features/record/RecordView.test.tsx src/features/seal/gesture/classifyHandPose.test.ts src/features/seal/SealGesture.test.tsx src/features/galaxy/experienceFlow.test.ts src/features/galaxy/GalaxyView.test.tsx src/features/galaxy/layout.test.ts src/app/AppShell.test.tsx
npm run build
```

Expected:

```text
PASS  src/features/record/RecordView.test.tsx
PASS  src/features/seal/gesture/classifyHandPose.test.ts
PASS  src/features/seal/SealGesture.test.tsx
PASS  src/features/galaxy/experienceFlow.test.ts
PASS  src/features/galaxy/GalaxyView.test.tsx
PASS  src/features/galaxy/layout.test.ts
PASS  src/app/AppShell.test.tsx
vite v8...
✓ built in ...
```

- [ ] **Step 5: Commit**

```bash
git add client/src/features/record/RecordView.tsx client/src/features/record/RecordView.test.tsx
git commit -m "feat: align record fallback with galaxy stage flow"
```
