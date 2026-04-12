# Hand Pose Label Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a debug-only hand pose label near the palm centroid in the main galaxy page, using the approved `中文手势名 · tracking` format without changing any existing gesture behavior.

**Architecture:** Keep the feature in the React overlay layer. Reuse one shared Chinese pose-label helper for both gesture diagnostics and the new in-stage badge, and compute palm-centroid placement inside `GalaxyView` from existing telemetry landmarks so `ThreeGalaxyStage` stays focused on particles and artifact rendering.

**Tech Stack:** React, TypeScript, Vite, Vitest, Testing Library, CSS

---

## File Map

- Modify: `client/src/features/seal/GestureShowcase.tsx`
  - Replace the local Chinese pose-name formatter with a shared helper so the new badge and existing diagnostics use the same wording.
- Create: `client/src/features/seal/gesture/poseLabel.ts`
  - Export a pure `formatPoseLabel` helper and a pure `formatPoseTrackingLabel` helper for the `中文手势名 · tracking` / `未知 · detecting` text.
- Create: `client/src/features/seal/gesture/poseLabel.test.ts`
  - Cover known pose mapping and fallback tracking-label behavior.
- Modify: `client/src/features/galaxy/GalaxyView.tsx`
  - Compute palm-centroid screen coordinates from telemetry landmarks, render the new debug badge, and hide it when no hand or no centroid is available.
- Modify: `client/src/features/galaxy/GalaxyView.test.tsx`
  - Add focused tests for badge visibility, fallback text, and hiding behavior.
- Modify: `client/src/styles/app.css`
  - Add compact debug-badge styling that reads as HUD rather than product UI.

### Task 1: Extract Shared Pose Label Helpers

**Files:**
- Create: `client/src/features/seal/gesture/poseLabel.ts`
- Create: `client/src/features/seal/gesture/poseLabel.test.ts`
- Modify: `client/src/features/seal/GestureShowcase.tsx`

- [ ] **Step 1: Write the failing helper tests**

```ts
import { describe, expect, it } from "vitest";
import { formatPoseLabel, formatPoseTrackingLabel } from "./poseLabel";

describe("poseLabel", () => {
  it("maps known hand poses to approved Chinese labels", () => {
    expect(formatPoseLabel("phone-hand")).toBe("打电话");
    expect(formatPoseLabel("pinch")).toBe("捏合");
    expect(formatPoseLabel("thumbs-up")).toBe("竖起拇指");
    expect(formatPoseLabel("pointing")).toBe("单指指向");
  });

  it("formats a tracking badge for known poses", () => {
    expect(formatPoseTrackingLabel("pinch")).toBe("捏合 · tracking");
  });

  it("falls back to unknown detecting text for missing or unknown poses", () => {
    expect(formatPoseTrackingLabel(undefined)).toBe("未知 · detecting");
  });
});
```

- [ ] **Step 2: Run the helper test to verify it fails**

Run: `npm test -- src/features/seal/gesture/poseLabel.test.ts`

Expected: FAIL with module-not-found or export-not-found because `poseLabel.ts` does not exist yet.

- [ ] **Step 3: Add the shared helper module**

```ts
import type { GestureTelemetry } from "./gestureEngine";

export function formatPoseLabel(pose?: GestureTelemetry["pose"]): string {
  if (pose === "phone-hand") return "打电话";
  if (pose === "fist") return "握拳";
  if (pose === "pinch") return "捏合";
  if (pose === "thumbs-up") return "竖起拇指";
  if (pose === "open-palm") return "张开手掌";
  if (pose === "v-sign") return "V 手势";
  if (pose === "pointing") return "单指指向";
  return "未知";
}

export function formatPoseTrackingLabel(pose?: GestureTelemetry["pose"]): string {
  const label = formatPoseLabel(pose);
  return label === "未知" ? "未知 · detecting" : `${label} · tracking`;
}
```

- [ ] **Step 4: Update `GestureShowcase` to import the shared formatter**

```ts
import { formatPoseLabel } from "./gesture/poseLabel";
```

Remove the old local `formatPoseLabel` function from `GestureShowcase.tsx` so there is one source of truth.

- [ ] **Step 5: Run the helper test to verify it passes**

Run: `npm test -- src/features/seal/gesture/poseLabel.test.ts`

Expected: PASS

- [ ] **Step 6: Commit the helper extraction**

```bash
git add client/src/features/seal/GestureShowcase.tsx client/src/features/seal/gesture/poseLabel.ts client/src/features/seal/gesture/poseLabel.test.ts
git commit -m "refactor: share gesture pose labels"
```

### Task 2: Add GalaxyView Hand Pose Badge Overlay

**Files:**
- Modify: `client/src/features/galaxy/GalaxyView.tsx`
- Modify: `client/src/styles/app.css`
- Test: `client/src/features/galaxy/GalaxyView.test.tsx`

- [ ] **Step 1: Write the failing GalaxyView tests**

Add these tests to `client/src/features/galaxy/GalaxyView.test.tsx`:

```ts
it("shows a hand pose badge near the palm centroid when telemetry has a known pose", () => {
  render(
    <GalaxyView
      entries={entries}
      gestureTelemetry={{
        source: "mediapipe",
        state: "tracking",
        pose: "pinch",
        at: Date.now(),
        landmarks: Array.from({ length: 21 }, (_, index) => ({
          x: 0.2 + index * 0.01,
          y: 0.15 + index * 0.01
        }))
      }}
    />
  );

  expect(screen.getByTestId("galaxy-hand-pose-label")).toHaveTextContent("捏合 · tracking");
});

it("shows unknown detecting text when a hand is present without a mapped pose", () => {
  render(
    <GalaxyView
      entries={entries}
      gestureTelemetry={{
        source: "mediapipe",
        state: "tracking",
        at: Date.now(),
        landmarks: Array.from({ length: 21 }, () => ({ x: 0.4, y: 0.35 }))
      }}
    />
  );

  expect(screen.getByTestId("galaxy-hand-pose-label")).toHaveTextContent("未知 · detecting");
});

it("hides the hand pose badge when no hand is present", () => {
  render(
    <GalaxyView
      entries={entries}
      gestureTelemetry={{
        source: "mediapipe",
        state: "no-hand",
        pose: "pinch",
        at: Date.now(),
        landmarks: []
      }}
    />
  );

  expect(screen.queryByTestId("galaxy-hand-pose-label")).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Run the GalaxyView test file to verify the new assertions fail**

Run: `npm test -- src/features/galaxy/GalaxyView.test.tsx`

Expected: FAIL because `galaxy-hand-pose-label` is not rendered yet.

- [ ] **Step 3: Add palm-centroid and badge rendering logic in `GalaxyView.tsx`**

Add a small pure helper near the top of the file:

```ts
function getPalmCentroidPercent(telemetry: GestureTelemetry | null): { left: number; top: number } | null {
  if (!telemetry?.landmarks?.length || telemetry.state === "no-hand") {
    return null;
  }

  const palmIndexes = [0, 5, 9, 13, 17];
  const points = palmIndexes
    .map((index) => telemetry.landmarks?.[index])
    .filter((point): point is NonNullable<(typeof telemetry.landmarks)[number]> => Boolean(point));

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
```

Then compute and render the badge:

```ts
const handPoseLabelPosition = getPalmCentroidPercent(gestureTelemetry);
const handPoseLabelText = handPoseLabelPosition
  ? formatPoseTrackingLabel(gestureTelemetry?.pose)
  : null;
```

```tsx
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
```

- [ ] **Step 4: Add the HUD styling in `app.css`**

```css
.galaxy-view__hand-pose-label {
  position: absolute;
  z-index: 5;
  transform: translate(14px, -118%);
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(8, 15, 32, 0.56);
  border: 1px solid rgba(248, 250, 252, 0.12);
  color: rgba(255, 248, 235, 0.94);
  font-size: 0.74rem;
  letter-spacing: 0.04em;
  box-shadow:
    0 10px 24px rgba(2, 6, 23, 0.26),
    0 0 18px rgba(250, 204, 21, 0.08);
  backdrop-filter: blur(8px);
  pointer-events: none;
  white-space: nowrap;
}
```

- [ ] **Step 5: Run the GalaxyView test file to verify it passes**

Run: `npm test -- src/features/galaxy/GalaxyView.test.tsx`

Expected: PASS

- [ ] **Step 6: Commit the overlay feature**

```bash
git add client/src/features/galaxy/GalaxyView.tsx client/src/features/galaxy/GalaxyView.test.tsx client/src/styles/app.css
git commit -m "feat: show hand pose badge on galaxy stage"
```

### Task 3: Regression and Build Verification

**Files:**
- Test: `client/src/features/seal/gesture/poseLabel.test.ts`
- Test: `client/src/features/galaxy/GalaxyView.test.tsx`
- Test: `client/src/app/AppShell.test.tsx`
- Test: `client/src/features/galaxy/layout.test.ts`
- Test: `client/src/features/galaxy/threeGalaxyPhysics.test.ts`

- [ ] **Step 1: Run the focused regression suite**

Run:

```bash
npm test -- src/features/seal/gesture/poseLabel.test.ts src/features/galaxy/GalaxyView.test.tsx src/app/AppShell.test.tsx src/features/galaxy/layout.test.ts src/features/galaxy/threeGalaxyPhysics.test.ts
```

Expected: PASS

- [ ] **Step 2: Run the production build**

Run: `npm run build`

Expected: PASS, with at most the existing Vite chunk-size warning.

- [ ] **Step 3: Commit the verified implementation**

```bash
git add client/src/features/seal/GestureShowcase.tsx client/src/features/seal/gesture/poseLabel.ts client/src/features/seal/gesture/poseLabel.test.ts client/src/features/galaxy/GalaxyView.tsx client/src/features/galaxy/GalaxyView.test.tsx client/src/styles/app.css
git commit -m "feat: add palm-centered hand pose debug label"
```
