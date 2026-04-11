# Three Galaxy Stage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move galaxy artifact bodies from SVG into the shared three.js stage and add single-finger repulsion so stars and comets visibly react when the user grazes them.

**Architecture:** Keep `GalaxyView` as the React composition shell and upgrade `ThreeGalaxyStage` into the single renderer for gesture particles plus diary stars plus future comets. Put repulsion math into a small pure helper so the three scene can stay imperative while the interaction rules remain testable and deterministic.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, Testing Library, three.js

---

## File Structure

- `client/src/features/galaxy/layout.ts`
  Responsibility: deterministic mapping from `MemoryEntry` to artifact nodes the three scene can consume.
- `client/src/features/galaxy/layout.test.ts`
  Responsibility: keep artifact node shape and data propagation stable.
- `client/src/features/galaxy/threeGalaxyPhysics.ts`
  Responsibility: pure math for nearest-artifact lookup, repulsion vectors, and return-to-rest easing.
- `client/src/features/galaxy/threeGalaxyPhysics.test.ts`
  Responsibility: deterministic unit tests for repulsion behavior without involving WebGL.
- `client/src/features/galaxy/ThreeGalaxyStage.tsx`
  Responsibility: render hand particles plus three.js artifact objects in one scene and apply repulsion offsets from pointing telemetry.
- `client/src/features/galaxy/GalaxyView.tsx`
  Responsibility: remain the React shell, pass artifact nodes and highlight state into the three stage, and remove the current SVG artifact body layer.
- `client/src/features/galaxy/GalaxyView.test.tsx`
  Responsibility: verify the new prop contract, removal of SVG artifact dependence, and continued overlay rendering.
- `client/src/styles/app.css`
  Responsibility: keep overlay layering correct after the stage becomes the primary artifact renderer.

### Task 1: Add Pure Physics For Nearest Artifact And Repulsion

**Files:**
- Create: `client/src/features/galaxy/threeGalaxyPhysics.ts`
- Create: `client/src/features/galaxy/threeGalaxyPhysics.test.ts`

- [ ] **Step 1: Write the failing physics tests**

```ts
import { describe, expect, it } from "vitest";
import {
  createArtifactRestState,
  findNearestArtifact,
  updateArtifactRepulsion
} from "./threeGalaxyPhysics";

const artifacts = [
  { id: "alpha", x: 80, y: 120, kind: "diary-star" as const },
  { id: "beta", x: 320, y: 180, kind: "future-comet" as const }
];

describe("threeGalaxyPhysics", () => {
  it("finds the nearest artifact to the fingertip", () => {
    const nearest = findNearestArtifact(artifacts, { x: 92, y: 128 });
    expect(nearest?.id).toBe("alpha");
  });

  it("pushes an artifact away from the fingertip inside the repulsion radius", () => {
    const state = createArtifactRestState(artifacts);
    const next = updateArtifactRepulsion(state, {
      fingertip: { x: 92, y: 128 },
      radius: 72,
      strength: 18,
      returnLerp: 0.12
    }, artifacts);

    expect(next.alpha.offsetX).toBeLessThan(0);
    expect(next.alpha.offsetY).toBeLessThan(0);
    expect(next.alpha.glowBoost).toBeGreaterThan(0);
  });

  it("eases offsets back toward rest when the fingertip leaves", () => {
    const state = {
      alpha: { offsetX: 10, offsetY: -8, glowBoost: 0.4 },
      beta: { offsetX: 0, offsetY: 0, glowBoost: 0 }
    };

    const next = updateArtifactRepulsion(state, {
      fingertip: null,
      radius: 72,
      strength: 18,
      returnLerp: 0.25
    }, artifacts);

    expect(next.alpha.offsetX).toBeLessThan(10);
    expect(next.alpha.offsetY).toBeGreaterThan(-8);
    expect(next.alpha.glowBoost).toBeLessThan(0.4);
  });
});
```

- [ ] **Step 2: Run the physics test to verify it fails**

Run:

```bash
cd client
npm test -- src/features/galaxy/threeGalaxyPhysics.test.ts
```

Expected:

```text
FAIL  src/features/galaxy/threeGalaxyPhysics.test.ts
Error: Failed to resolve import "./threeGalaxyPhysics"
```

- [ ] **Step 3: Implement the minimal pure repulsion helper**

```ts
// client/src/features/galaxy/threeGalaxyPhysics.ts
export type ArtifactPoint = {
  id: string;
  x: number;
  y: number;
  kind: "diary-star" | "future-comet";
};

export type ArtifactMotionState = Record<
  string,
  { offsetX: number; offsetY: number; glowBoost: number }
>;

export function createArtifactRestState(artifacts: ArtifactPoint[]): ArtifactMotionState {
  return Object.fromEntries(
    artifacts.map((artifact) => [
      artifact.id,
      { offsetX: 0, offsetY: 0, glowBoost: 0 }
    ])
  );
}

export function findNearestArtifact(
  artifacts: ArtifactPoint[],
  fingertip: { x: number; y: number } | null
) {
  if (!fingertip) return null;
  return artifacts
    .map((artifact) => ({
      artifact,
      distance: Math.hypot(artifact.x - fingertip.x, artifact.y - fingertip.y)
    }))
    .sort((a, b) => a.distance - b.distance)[0]?.artifact ?? null;
}
```

```ts
export function updateArtifactRepulsion(
  current: ArtifactMotionState,
  input: {
    fingertip: { x: number; y: number } | null;
    radius: number;
    strength: number;
    returnLerp: number;
  },
  artifacts: ArtifactPoint[] = []
): ArtifactMotionState {
  if (!input.fingertip) {
    return Object.fromEntries(
      Object.entries(current).map(([id, state]) => [
        id,
        {
          offsetX: state.offsetX * (1 - input.returnLerp),
          offsetY: state.offsetY * (1 - input.returnLerp),
          glowBoost: state.glowBoost * (1 - input.returnLerp)
        }
      ])
    );
  }

  const nearest = findNearestArtifact(artifacts, input.fingertip);
  return Object.fromEntries(
    Object.entries(current).map(([id, state]) => {
      if (!nearest || nearest.id !== id) {
        return [
          id,
          {
            offsetX: state.offsetX * (1 - input.returnLerp),
            offsetY: state.offsetY * (1 - input.returnLerp),
            glowBoost: state.glowBoost * (1 - input.returnLerp)
          }
        ];
      }

      const dx = nearest.x - input.fingertip.x;
      const dy = nearest.y - input.fingertip.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const influence = Math.max(0, 1 - distance / input.radius);
      const push = input.strength * influence;

      return [
        id,
        {
          offsetX: (dx / distance) * push,
          offsetY: (dy / distance) * push,
          glowBoost: Math.min(1, influence)
        }
      ];
    })
  );
}
```

- [ ] **Step 4: Run the physics test again**

Run:

```bash
cd client
npm test -- src/features/galaxy/threeGalaxyPhysics.test.ts
```

Expected:

```text
PASS  src/features/galaxy/threeGalaxyPhysics.test.ts
3 passed
```

- [ ] **Step 5: Commit**

```bash
git add client/src/features/galaxy/threeGalaxyPhysics.ts client/src/features/galaxy/threeGalaxyPhysics.test.ts
git commit -m "feat: add three galaxy repulsion physics"
```

### Task 2: Normalize Shared Stage Dimensions For Three And React

**Files:**
- Modify: `client/src/features/galaxy/layout.ts`
- Modify: `client/src/features/galaxy/layout.test.ts`

- [ ] **Step 1: Write the failing layout assertion for shared stage dimensions**

```ts
import { GALAXY_STAGE_HEIGHT, GALAXY_STAGE_WIDTH, mapEntriesToStars } from "./layout";

expect(GALAXY_STAGE_WIDTH).toBe(760);
expect(GALAXY_STAGE_HEIGHT).toBe(360);
expect(stars[0].x).toBeLessThan(GALAXY_STAGE_WIDTH);
expect(stars[0].y).toBeLessThan(GALAXY_STAGE_HEIGHT);
```

- [ ] **Step 2: Run the layout test to verify current failure**

Run:

```bash
cd client
npm test -- src/features/galaxy/layout.test.ts
```

Expected:

```text
FAIL  src/features/galaxy/layout.test.ts
No matching export in "./layout" for import "GALAXY_STAGE_WIDTH"
```

- [ ] **Step 3: Export shared stage dimensions and keep the artifact node contract explicit**

```ts
// client/src/features/galaxy/layout.ts
export const GALAXY_STAGE_WIDTH = 760;
export const GALAXY_STAGE_HEIGHT = 360;

export type StageArtifactNode = {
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

export function mapEntriesToStars(entries: MemoryEntry[]): StageArtifactNode[] {
  return entries.map((entry, index) => {
    const col = index % 5;
    const row = Math.floor(index / 5);
    const spiralOffset = (index % 2) * 12;
    return {
      id: entry.id,
      kind: entry.artifactKind,
      x: 60 + col * 110 + spiralOffset,
      y: 120 + row * 90 - spiralOffset,
      color: colorByEmotion[entry.emotionTag] ?? "#9CA3AF",
      title: entry.memoryTitle,
      emotion: entry.emotionTag,
      futureMessage: entry.futureMessage,
      reopenAt: entry.reopenAt,
      rawTranscript: entry.rawTranscript
    };
  });
}
```

- [ ] **Step 4: Run the layout test again**

Run:

```bash
cd client
npm test -- src/features/galaxy/layout.test.ts
```

Expected:

```text
PASS  src/features/galaxy/layout.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add client/src/features/galaxy/layout.ts client/src/features/galaxy/layout.test.ts
git commit -m "refactor: share galaxy stage dimensions"
```

### Task 3: Upgrade ThreeGalaxyStage Into The Shared Artifact Renderer

**Files:**
- Modify: `client/src/features/galaxy/ThreeGalaxyStage.tsx`
- Test: `client/src/features/galaxy/threeGalaxyPhysics.test.ts`

- [ ] **Step 1: Add a failing stage contract test through GalaxyView first**

```tsx
expect(screen.queryByTestId("star-alpha")).not.toBeInTheDocument();
expect(screen.getByTestId("galaxy-three-layer")).toBeInTheDocument();
```

Run this failure through the GalaxyView test in Task 4 rather than creating a brittle WebGL DOM assertion here.

- [ ] **Step 2: Expand the three stage prop contract**

```ts
// client/src/features/galaxy/ThreeGalaxyStage.tsx
import type { StageArtifactNode } from "./layout";

type ThreeGalaxyStageProps = {
  gestureTelemetry?: GestureTelemetry | null;
  artifacts?: StageArtifactNode[];
  highlightedArtifactId?: string | null;
  openedArtifactId?: string | null;
};
```

- [ ] **Step 3: Add sprite objects for stars and comets, plus repulsion updates**

```ts
const artifactObjects = new Map<
  string,
  {
    core: THREE.Sprite;
    halo: THREE.Sprite;
    trail: THREE.Sprite[];
    baseX: number;
    baseY: number;
    kind: "diary-star" | "future-comet";
  }
>();
```

```ts
const diaryTexture = createParticleTexture("rgba(255,253,220,1)", "rgba(252,211,77,0.48)");
const cometTexture = createParticleTexture("rgba(255,255,255,1)", "rgba(125,211,252,0.52)");
```

```ts
const artifactMotion = updateArtifactRepulsion(
  artifactMotionRef.current,
  {
    fingertip: pointingTip,
    radius: 72,
    strength: 18,
    returnLerp: 0.12
  },
  artifacts.map(({ id, x, y, kind }) => ({ id, x, y, kind }))
);
artifactMotionRef.current = artifactMotion;
```

```ts
objects.core.position.set(
  objects.baseX + motion.offsetX,
  objects.baseY + motion.offsetY,
  0
);
objects.halo.material.opacity = baseHaloOpacity + motion.glowBoost * 0.25;
```

- [ ] **Step 4: Verify the component still builds via the downstream GalaxyView test**

Run:

```bash
cd client
npm test -- src/features/galaxy/GalaxyView.test.tsx
```

Expected:

```text
FAIL before Task 4 updates because GalaxyView still expects SVG artifacts
```

- [ ] **Step 5: Commit**

```bash
git add client/src/features/galaxy/ThreeGalaxyStage.tsx
git commit -m "feat: render galaxy artifacts in three stage"
```

### Task 4: Remove The SVG Artifact Layer And Wire GalaxyView Into Three

**Files:**
- Modify: `client/src/features/galaxy/GalaxyView.tsx`
- Modify: `client/src/features/galaxy/GalaxyView.test.tsx`
- Modify: `client/src/styles/app.css`

- [ ] **Step 1: Rewrite the failing GalaxyView tests for the new rendering contract**

```tsx
it("keeps overlays but removes the old SVG artifact body layer", () => {
  render(<GalaxyView entries={entries} mode="browsing" />);

  expect(screen.getByTestId("galaxy-three-layer")).toBeInTheDocument();
  expect(screen.queryByTestId("star-alpha")).not.toBeInTheDocument();
  expect(screen.getByText("Alpha star")).toBeInTheDocument();
});

it("still renders selection targets above the three stage", () => {
  render(
    <GalaxyView
      entries={entries}
      mode="type-selection"
      selectedTarget="future-comet"
    />
  );

  expect(screen.getByTestId("galaxy-selection-targets")).toBeInTheDocument();
  expect(screen.getByTestId("selection-target-future-comet")).toHaveAttribute("data-active", "true");
});
```

- [ ] **Step 2: Run the GalaxyView tests to verify they fail**

Run:

```bash
cd client
npm test -- src/features/galaxy/GalaxyView.test.tsx
```

Expected:

```text
FAIL  src/features/galaxy/GalaxyView.test.tsx
Found element by [data-testid="star-alpha"] when test expected it to be removed
```

- [ ] **Step 3: Pass artifact nodes and highlight state into ThreeGalaxyStage, and remove SVG bodies**

```tsx
// client/src/features/galaxy/GalaxyView.tsx
const artifacts = useMemo(() => mapEntriesToStars(entries), [entries]);
const activeArtifact = artifacts.find((artifact) => artifact.id === activeId) ?? null;
const openedArtifact = artifacts.find((artifact) => artifact.id === openedEntryId) ?? null;
```

```tsx
<ThreeGalaxyStage
  gestureTelemetry={gestureTelemetry}
  artifacts={artifacts}
  highlightedArtifactId={activeId}
  openedArtifactId={openedEntryId}
/>
```

```tsx
{/* Remove the current SVG artifact mapping.
   Keep only atmospheric background if desired, or replace it with a decorative rect. */}
<div className="galaxy-view__artifacts-shell" aria-hidden="true" />
```

```css
/* client/src/styles/app.css */
.galaxy-view__three-layer {
  position: absolute;
  inset: 0;
  z-index: 2;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.galaxy-view__draft-layer,
.galaxy-view__selection-targets,
.galaxy-view__opened-artifact,
.galaxy-view__detail,
.galaxy-view__voice-badge {
  position: relative;
  z-index: 5;
}
```

- [ ] **Step 4: Run the GalaxyView tests again**

Run:

```bash
cd client
npm test -- src/features/galaxy/GalaxyView.test.tsx
```

Expected:

```text
PASS  src/features/galaxy/GalaxyView.test.tsx
```

- [ ] **Step 5: Commit**

```bash
git add client/src/features/galaxy/GalaxyView.tsx client/src/features/galaxy/GalaxyView.test.tsx client/src/styles/app.css
git commit -m "refactor: move galaxy artifact rendering to three"
```

### Task 5: Run Focused Regression And Production Verification

**Files:**
- Test: `client/src/features/galaxy/threeGalaxyPhysics.test.ts`
- Test: `client/src/features/galaxy/layout.test.ts`
- Test: `client/src/features/galaxy/GalaxyView.test.tsx`
- Test: `client/src/app/AppShell.test.tsx`

- [ ] **Step 1: Run the focused regression suite**

Run:

```bash
cd client
npm test -- src/features/galaxy/threeGalaxyPhysics.test.ts src/features/galaxy/layout.test.ts src/features/galaxy/GalaxyView.test.tsx src/app/AppShell.test.tsx
```

Expected:

```text
PASS  src/features/galaxy/threeGalaxyPhysics.test.ts
PASS  src/features/galaxy/layout.test.ts
PASS  src/features/galaxy/GalaxyView.test.tsx
PASS  src/app/AppShell.test.tsx
```

- [ ] **Step 2: Run the full frontend test suite**

Run:

```bash
cd client
npm test
```

Expected:

```text
PASS  10+ test files
```

- [ ] **Step 3: Run the production build**

Run:

```bash
cd client
npm run build
```

Expected:

```text
vite v8...
✓ built in ...
```

- [ ] **Step 4: Sanity-check the warning profile**

Expected:

```text
Chunk size warning may remain; no build failure is acceptable for this step.
```

- [ ] **Step 5: Commit**

```bash
git add client/src/features/galaxy/threeGalaxyPhysics.ts client/src/features/galaxy/threeGalaxyPhysics.test.ts client/src/features/galaxy/layout.ts client/src/features/galaxy/layout.test.ts client/src/features/galaxy/ThreeGalaxyStage.tsx client/src/features/galaxy/GalaxyView.tsx client/src/features/galaxy/GalaxyView.test.tsx client/src/styles/app.css
git commit -m "feat: move galaxy artifacts into three stage"
```
