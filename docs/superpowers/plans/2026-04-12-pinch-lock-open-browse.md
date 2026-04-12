# Pinch Lock Open Browse Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current browse-time `pinch => immediate open` behavior with a two-step artifact interaction: pinch to lock the nearest artifact, then spread the same pinch quickly to open it, with a floating label shown beside the locked artifact.

**Architecture:** Keep artifact creation and voice flow unchanged. Add a dedicated browse lock cycle in `AppShell`, expose locked artifact presentation through `GalaxyView`, and let `ThreeGalaxyStage` visually distinguish passive pointing highlight from active pinch lock. Use focused regression tests around the reducer-adjacent shell logic and the galaxy view interaction layer.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, three.js

---

## File Structure

### Existing files to modify

- `client/src/app/AppShell.tsx`
  Orchestrates gesture telemetry, browsing/opening flow, and passes galaxy interaction props into the view.
- `client/src/app/AppShell.test.tsx`
  Best place to lock the intended gesture-driven state transitions and prevent regressions.
- `client/src/features/galaxy/GalaxyView.tsx`
  Owns the in-stage floating label, hit layer, and forwards locked-artifact emphasis into the three.js stage.
- `client/src/features/galaxy/GalaxyView.test.tsx`
  Verifies floating label rendering and browse-stage interaction behavior.
- `client/src/features/galaxy/ThreeGalaxyStage.tsx`
  Already renders artifact bodies and pointing repulsion; extend it to visually emphasize the locked artifact.
- `client/src/styles/app.css`
  Holds the floating label styling and locked artifact overlay affordances.

### Optional focused helper file if needed

- `client/src/features/galaxy/browseLock.ts`
  Only create this if `AppShell.tsx` becomes unreadable. It would own pinch-cycle bookkeeping and spread-open detection. Do not create it unless the inline shell logic becomes too noisy.

## Task 1: Define browse-lock shell behavior in tests

**Files:**
- Modify: `client/src/app/AppShell.test.tsx`
- Reference: `client/src/app/AppShell.tsx`

- [ ] **Step 1: Write the failing test for pinch lock without immediate open**

Add a focused test that proves a browse pinch near a highlighted artifact does not open content immediately.

```tsx
it("locks the highlighted artifact on pinch without opening it immediately", async () => {
  render(<AppShell />);

  fireGestureTelemetry({
    pose: "pointing",
    landmarks: pointingLandmarksNearLeftArtifact()
  });

  fireGestureTelemetry({
    pose: "pinch",
    pinchDistance: 0.03,
    landmarks: pinchLandmarksNearLeftArtifact()
  });

  expect(screen.queryByTestId("galaxy-opened-artifact")).not.toBeInTheDocument();
  expect(screen.getByTestId("galaxy-locked-label")).toHaveTextContent("Alpha star");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
cd client
npm test -- src/app/AppShell.test.tsx
```

Expected: FAIL because the current implementation still treats browse pinch as immediate open, and no locked-label UI exists yet.

- [ ] **Step 3: Add tests for spread-open and pinch-release cancel**

Add two more cases before implementation:

```tsx
it("opens only when pinch distance expands quickly during the same pinch cycle", async () => {
  render(<AppShell />);

  fireGestureTelemetry({ pose: "pinch", pinchDistance: 0.03, landmarks: pinchLandmarksNearLeftArtifact() });
  fireGestureTelemetry({ pose: "pinch", pinchDistance: 0.11, landmarks: spreadPinchLandmarksNearLeftArtifact() });

  expect(await screen.findByTestId("galaxy-opened-artifact")).toBeInTheDocument();
});

it("cancels the lock when pinch is released before spread-open", () => {
  render(<AppShell />);

  fireGestureTelemetry({ pose: "pinch", pinchDistance: 0.03, landmarks: pinchLandmarksNearLeftArtifact() });
  fireGestureTelemetry({ pose: "unknown", pinchDistance: 0.08, landmarks: neutralLandmarks() });

  expect(screen.queryByTestId("galaxy-locked-label")).not.toBeInTheDocument();
  expect(screen.queryByTestId("galaxy-opened-artifact")).not.toBeInTheDocument();
});
```

- [ ] **Step 4: Run the shell test file again**

Run:

```bash
cd client
npm test -- src/app/AppShell.test.tsx
```

Expected: FAIL with missing locked-label behavior and incorrect browse pinch behavior.

- [ ] **Step 5: Commit**

```bash
git add client/src/app/AppShell.test.tsx
git commit -m "test: define pinch lock browse flow"
```

## Task 2: Implement pinch-cycle state and spread-open detection

**Files:**
- Modify: `client/src/app/AppShell.tsx`
- Test: `client/src/app/AppShell.test.tsx`
- Optional Create: `client/src/features/galaxy/browseLock.ts`

- [ ] **Step 1: Add minimal pinch-cycle state in `AppShell.tsx`**

Track one browse pinch cycle with refs or state:

```ts
const browseLockRef = useRef<{
  lockedEntryId: string | null;
  baselinePinchDistance: number | null;
  lockStartedAt: number | null;
  openedInCycle: boolean;
} | null>(null);
```

Also add derived UI state:

```ts
const [lockedEntryId, setLockedEntryId] = useState<string | null>(null);
```

- [ ] **Step 2: Replace browse pinch immediate-open logic with lock acquisition**

Update `handlePinchDetected` or fold the logic into `handleGestureTelemetry` so browse pinch behaves like:

```ts
if (experienceState.mode === "browsing" && telemetry.pose === "pinch") {
  if (!browseLockRef.current?.lockedEntryId) {
    const entryId = experienceState.highlightedEntryId;
    if (!entryId) return;

    browseLockRef.current = {
      lockedEntryId: entryId,
      baselinePinchDistance: telemetry.pinchDistance ?? null,
      lockStartedAt: telemetry.at,
      openedInCycle: false
    };
    setLockedEntryId(entryId);
    setGestureTriggerMessage("已锁定当前星体，继续捏住并快速张开可打开内容。");
    return;
  }
}
```

- [ ] **Step 3: Add spread-open detection during the same pinch cycle**

Implement the open threshold using both distance delta and elapsed time:

```ts
const lock = browseLockRef.current;
const pinchDistance = telemetry.pinchDistance ?? 0;
const elapsed = telemetry.at - (lock?.lockStartedAt ?? telemetry.at);
const baseline = lock?.baselinePinchDistance ?? pinchDistance;
const spreadDelta = pinchDistance - baseline;

if (
  lock?.lockedEntryId &&
  !lock.openedInCycle &&
  spreadDelta >= 0.05 &&
  elapsed <= 900
) {
  dispatch({ type: "artifact-highlighted", entryId: lock.lockedEntryId });
  dispatch({ type: "artifact-opened" });
  lock.openedInCycle = true;
  setGestureTriggerMessage("已打开当前锁定内容。");
}
```

- [ ] **Step 4: Cancel the lock when pinch ends without opening**

When pose leaves `pinch`:

```ts
if (previous?.pose === "pinch" && telemetry.pose !== "pinch") {
  if (!browseLockRef.current?.openedInCycle) {
    setGestureTriggerMessage("已取消当前锁定。");
  }
  browseLockRef.current = null;
  setLockedEntryId(null);
}
```

- [ ] **Step 5: Keep `fist` close behavior and clear lock on close**

```ts
if (telemetry.pose === "fist" && experienceState.mode === "opened") {
  dispatch({ type: "artifact-closed" });
  browseLockRef.current = null;
  setLockedEntryId(null);
}
```

- [ ] **Step 6: Run tests to verify shell behavior passes**

Run:

```bash
cd client
npm test -- src/app/AppShell.test.tsx
```

Expected: PASS, including the new lock, cancel, and spread-open cases.

- [ ] **Step 7: Commit**

```bash
git add client/src/app/AppShell.tsx client/src/app/AppShell.test.tsx
git commit -m "feat: add pinch lock browse flow"
```

## Task 3: Render floating label and locked-artifact presentation

**Files:**
- Modify: `client/src/features/galaxy/GalaxyView.tsx`
- Modify: `client/src/features/galaxy/GalaxyView.test.tsx`
- Modify: `client/src/styles/app.css`

- [ ] **Step 1: Add the failing view test for the floating label**

Write a view-level test that asserts the locked artifact label appears beside the artifact.

```tsx
it("shows a floating label beside the locked artifact", () => {
  render(
    <GalaxyView
      entries={entries}
      mode="browsing"
      lockedEntryId="alpha"
    />
  );

  expect(screen.getByTestId("galaxy-locked-label")).toHaveTextContent("Alpha star");
  expect(screen.getByTestId("galaxy-locked-label")).toHaveTextContent("2026");
});
```

- [ ] **Step 2: Run the galaxy view tests to verify failure**

Run:

```bash
cd client
npm test -- src/features/galaxy/GalaxyView.test.tsx
```

Expected: FAIL because `lockedEntryId` and the floating label do not exist yet.

- [ ] **Step 3: Add `lockedEntryId` prop and render the stage-adjacent label**

Extend the props:

```ts
type GalaxyViewProps = {
  // ...
  lockedEntryId?: string | null;
};
```

Render the label near the locked artifact:

```tsx
const lockedStar = stars.find((star) => star.id === lockedEntryId) ?? null;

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
    <span>{new Date(lockedStar.reopenAt).toLocaleDateString()}</span>
  </div>
)}
```

- [ ] **Step 4: Add compact floating-label styling**

Add CSS:

```css
.galaxy-view__locked-label {
  position: absolute;
  z-index: 5;
  transform: translate(14px, -120%);
  display: inline-flex;
  flex-direction: column;
  gap: 4px;
  min-width: 132px;
  padding: 10px 12px;
  border-radius: 14px;
  background: rgba(8, 15, 32, 0.74);
  border: 1px solid rgba(125, 211, 252, 0.24);
  box-shadow: 0 14px 32px rgba(2, 6, 23, 0.34);
  backdrop-filter: blur(10px);
}
```

- [ ] **Step 5: Run view tests to verify the label passes**

Run:

```bash
cd client
npm test -- src/features/galaxy/GalaxyView.test.tsx
```

Expected: PASS with the new locked-label assertions.

- [ ] **Step 6: Commit**

```bash
git add client/src/features/galaxy/GalaxyView.tsx client/src/features/galaxy/GalaxyView.test.tsx client/src/styles/app.css
git commit -m "feat: add locked artifact floating label"
```

## Task 4: Differentiate locked artifact emphasis in the three.js stage

**Files:**
- Modify: `client/src/features/galaxy/ThreeGalaxyStage.tsx`
- Modify: `client/src/features/galaxy/GalaxyView.tsx`
- Test: `client/src/features/galaxy/GalaxyView.test.tsx`

- [ ] **Step 1: Thread `lockedEntryId` from shell into the view and stage**

Pass the new prop through `AppShell` and `GalaxyView`:

```tsx
<GalaxyView
  // ...
  lockedEntryId={lockedEntryId}
/>
```

```tsx
<ThreeGalaxyStage
  artifacts={stars}
  activeArtifactId={activeId}
  lockedArtifactId={lockedEntryId}
  gestureTelemetry={gestureTelemetry}
/>
```

- [ ] **Step 2: Extend `ThreeGalaxyStage` props**

```ts
type ThreeGalaxyStageProps = {
  artifacts?: StageArtifactNode[];
  activeArtifactId?: string | null;
  lockedArtifactId?: string | null;
  gestureTelemetry?: GestureTelemetry | null;
};
```

- [ ] **Step 3: Add stronger locked emphasis than passive highlight**

Inside the animation loop, distinguish active lock from passive highlight:

```ts
const isLocked = lockedArtifactIdRef.current === artifact.id;
const isActive = activeArtifactIdRef.current === artifact.id;

artifact.core.scale.setScalar(
  baseScale * pulse * (isLocked ? 1.22 : isActive ? 1.1 : 1)
);
artifact.halo.material.opacity =
  baseHaloOpacity + (isLocked ? 0.18 : isActive ? 0.08 : 0);
```

If stable, add a subtle pull toward the current pinch center only when locked:

```ts
if (isLocked && pinchCenterRef.current) {
  artifact.root.position.x += (pinchCenterRef.current.x - artifact.root.position.x) * 0.04;
  artifact.root.position.y += (pinchCenterRef.current.y - artifact.root.position.y) * 0.04;
}
```

- [ ] **Step 4: Run focused tests**

Run:

```bash
cd client
npm test -- src/features/galaxy/GalaxyView.test.tsx src/app/AppShell.test.tsx
```

Expected: PASS, with no regression in opened-artifact rendering.

- [ ] **Step 5: Commit**

```bash
git add client/src/app/AppShell.tsx client/src/features/galaxy/GalaxyView.tsx client/src/features/galaxy/ThreeGalaxyStage.tsx client/src/app/AppShell.test.tsx client/src/features/galaxy/GalaxyView.test.tsx
git commit -m "feat: emphasize locked galaxy artifacts"
```

## Task 5: Full regression and production verification

**Files:**
- Verify only; no planned source edits

- [ ] **Step 1: Run the focused regression suite**

Run:

```bash
cd client
npm test -- src/app/AppShell.test.tsx src/features/galaxy/GalaxyView.test.tsx src/features/seal/SealGesture.test.tsx
```

Expected: PASS

- [ ] **Step 2: Run the broader galaxy and gesture support tests**

Run:

```bash
cd client
npm test -- src/features/galaxy/layout.test.ts src/features/galaxy/threeGalaxyPhysics.test.ts src/features/seal/gesture/classifyHandPose.test.ts
```

Expected: PASS

- [ ] **Step 3: Run production build**

Run:

```bash
cd client
npm run build
```

Expected: PASS with at most the existing chunk-size warning.

- [ ] **Step 4: Commit verification-safe changes if any**

```bash
git status --short
```

Expected: no unreviewed accidental file changes beyond the planned implementation set.

## Self-Review

### Spec coverage

- Browse pinch no longer opens immediately: covered by Task 1 and Task 2.
- Lock exactly one artifact per pinch cycle: covered by Task 2.
- Floating title/time label beside the artifact: covered by Task 3.
- Spread-open only on quick pinch expansion: covered by Task 2.
- Fist closes opened content: preserved and re-verified in Task 2 and Task 5.
- No changes to voice input and artifact creation flow: maintained by limiting code changes to browse interaction surfaces and guarded by Task 5 regression.

No spec gaps found.

### Placeholder scan

- Removed vague “add validation” or “write tests” wording.
- Every task includes concrete file paths, commands, and code targets.

### Type consistency

- Use `lockedEntryId` consistently from `AppShell` to `GalaxyView` to `ThreeGalaxyStage`.
- Keep `activeArtifactId` for passive browsing highlight and `lockedArtifactId` for pinch capture emphasis.
- Keep opened content driven by `openedEntryId`.

