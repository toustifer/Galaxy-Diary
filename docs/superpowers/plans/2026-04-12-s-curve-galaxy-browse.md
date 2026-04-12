# S-Curve Galaxy Browse Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current grid-like diary browse layout with a strictly chronological `S`-curve galaxy spine, then reinforce that spine with restrained three.js path effects.

**Architecture:** Move chronological ordering and `S`-curve sampling into the pure galaxy layout layer so React hit targets and three.js visuals consume the same coordinates. Keep `GalaxyView` as the overlay and interaction layer, while `ThreeGalaxyStage` adds path-aligned dust, neighbor links, and local emphasis without becoming the source of truth for positions.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, Testing Library, three.js

---

## File Structure

### Existing files to modify

- `client/src/features/galaxy/layout.ts`
  Replace the current grid placement with deterministic chronological sorting and `S`-curve coordinate sampling.
- `client/src/features/galaxy/layout.test.ts`
  Lock the new ordering and `S`-curve geometry invariants with pure tests.
- `client/src/features/galaxy/GalaxyView.tsx`
  Consume the new path-based coordinates without inventing a second placement rule. Only adjust state synchronization if the new sorted order exposes browse bugs.
- `client/src/features/galaxy/GalaxyView.test.tsx`
  Verify overlay hit targets and locked labels still align after the layout shifts from grid to `S` curve.
- `client/src/features/galaxy/ThreeGalaxyStage.tsx`
  Add `S`-aligned dust, neighbor-link atmosphere, and local path brightening around active or locked nodes.
- `client/src/features/galaxy/threeGalaxyPhysics.test.ts`
  Re-verify nearest-artifact helpers against curved coordinates rather than the old grid assumptions.

### Optional focused helper file if needed

- `client/src/features/galaxy/sCurvePath.ts`
  Create this only if `layout.ts` becomes too noisy. It would own pure `S`-curve sampling helpers shared by layout tests and three.js atmosphere generation.

## Task 1: Define chronological `S`-curve layout behavior in pure tests

**Files:**
- Modify: `client/src/features/galaxy/layout.test.ts`
- Reference: `client/src/features/galaxy/layout.ts`

- [ ] **Step 1: Add a reusable fixture helper for chronological layout tests**

```ts
function baseEntry(id: string, createdAt: string, emotionTag = "warm") {
  return {
    id,
    artifactKind: "diary-star",
    createdAt,
    rawTranscript: `${id}-transcript`,
    memoryTitle: `${id}-title`,
    emotionTag,
    futureMessage: `${id}-future`,
    reopenAt: "2026-05-20T00:00:00.000Z",
    sealedByGesture: true
  };
}
```

- [ ] **Step 2: Replace the old grid-coordinate assertions with chronological ordering coverage**

```ts
it("sorts entries by createdAt ascending before mapping them to stars", () => {
  const entries = [
    baseEntry("latest", "2026-04-12T12:00:00.000Z"),
    {
      ...baseEntry("oldest", "2026-04-10T08:00:00.000Z", "unknown"),
      artifactKind: "future-comet"
    },
    baseEntry("middle", "2026-04-11T09:00:00.000Z", "reflective")
  ];

  const stars = mapEntriesToStars(entries as any);

  expect(stars.map((star) => star.id)).toEqual(["oldest", "middle", "latest"]);
  expect(stars[0].kind).toBe("future-comet");
  expect(stars[1].color).toBe("#93C5FD");
  expect(stars[2].title).toBe("latest-title");
});

it("preserves input order for entries that share the same createdAt", () => {
  const entries = [
    baseEntry("alpha", "2026-04-10T00:00:00.000Z"),
    baseEntry("beta", "2026-04-10T00:00:00.000Z"),
    baseEntry("gamma", "2026-04-11T00:00:00.000Z")
  ];

  const stars = mapEntriesToStars(entries as any);

  expect(stars.map((star) => star.id)).toEqual(["alpha", "beta", "gamma"]);
});
```

- [ ] **Step 3: Add geometry tests that prove the output forms one bounded `S` path**

```ts
it("maps artifacts onto one bounded S-shaped spine", () => {
  const entries = Array.from({ length: 7 }, (_, index) =>
    baseEntry(`entry-${index}`, `2026-04-${10 + index}T00:00:00.000Z`)
  );

  const stars = mapEntriesToStars(entries as any);
  const yDeltas = stars.slice(1).map((star, index) => star.y - stars[index].y);

  expect(stars.every((star) => star.x > 0 && star.x < GALAXY_STAGE_WIDTH)).toBe(true);
  expect(stars.every((star) => star.y > 0 && star.y < GALAXY_STAGE_HEIGHT)).toBe(true);
  expect(stars.every((star, index) => index === 0 || star.x > stars[index - 1].x)).toBe(true);
  expect(yDeltas.some((delta) => delta > 0)).toBe(true);
  expect(yDeltas.some((delta) => delta < 0)).toBe(true);
});

it("keeps local breathing offsets small enough to preserve chronological readability", () => {
  const entries = Array.from({ length: 9 }, (_, index) =>
    baseEntry(`entry-${index}`, `2026-04-${10 + index}T00:00:00.000Z`)
  );

  const stars = mapEntriesToStars(entries as any);

  for (let index = 1; index < stars.length; index += 1) {
    expect(stars[index].x).toBeGreaterThan(stars[index - 1].x + 20);
  }
});
```

- [ ] **Step 4: Run the layout test file to verify failure against the current grid**

Run: `npm test -- src/features/galaxy/layout.test.ts`

Expected: FAIL because the current implementation still returns grid coordinates and does not sort by `createdAt`.

- [ ] **Step 5: Commit the red tests**

```bash
git add client/src/features/galaxy/layout.test.ts
git commit -m "test: define s-curve galaxy layout behavior"
```

## Task 2: Implement deterministic chronological `S`-curve mapping

**Files:**
- Modify: `client/src/features/galaxy/layout.ts`
- Test: `client/src/features/galaxy/layout.test.ts`
- Optional Create: `client/src/features/galaxy/sCurvePath.ts`
- [ ] **Step 1: Add a stable chronological sort inside `mapEntriesToStars`**

```ts
type IndexedEntry = {
  entry: MemoryEntry;
  originalIndex: number;
};

const sortedEntries = entries
  .map((entry, originalIndex): IndexedEntry => ({ entry, originalIndex }))
  .sort((left, right) => {
    const timeDelta = Date.parse(left.entry.createdAt) - Date.parse(right.entry.createdAt);
    return timeDelta !== 0 ? timeDelta : left.originalIndex - right.originalIndex;
  });
```

- [ ] **Step 2: Add a pure `S`-curve sampler with bounded stage padding**

```ts
const HORIZONTAL_PADDING = 72;
const TOP_PADDING = 72;
const BOTTOM_PADDING = 68;
const BREATHING_AMPLITUDE = 10;

function sampleSCurve(progress: number) {
  const usableWidth = GALAXY_STAGE_WIDTH - HORIZONTAL_PADDING * 2;
  const usableHeight = GALAXY_STAGE_HEIGHT - TOP_PADDING - BOTTOM_PADDING;
  const x = HORIZONTAL_PADDING + usableWidth * progress;
  const spineY = TOP_PADDING + usableHeight * (0.5 - 0.28 * Math.sin(progress * Math.PI * 2));
  const normalOffset = Math.sin(progress * Math.PI * 6) * BREATHING_AMPLITUDE;

  return {
    x,
    y: spineY + normalOffset
  };
}
```

If `layout.ts` becomes unreadable, move `sampleSCurve` into `sCurvePath.ts` and export it back into `layout.ts`.

- [ ] **Step 3: Replace the grid-based mapping with sorted path placement**

```ts
export function mapEntriesToStars(entries: MemoryEntry[]): StageArtifactNode[] {
  if (!entries.length) {
    return [];
  }

  const sortedEntries = entries
    .map((entry, originalIndex) => ({ entry, originalIndex }))
    .sort((left, right) => {
      const timeDelta = Date.parse(left.entry.createdAt) - Date.parse(right.entry.createdAt);
      return timeDelta !== 0 ? timeDelta : left.originalIndex - right.originalIndex;
    });

  return sortedEntries.map(({ entry }, index) => {
    const progress = sortedEntries.length === 1 ? 0.5 : index / (sortedEntries.length - 1);
    const position = sampleSCurve(progress);

    return {
      id: entry.id,
      kind: entry.artifactKind,
      x: position.x,
      y: position.y,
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

- [ ] **Step 4: Run the layout tests again**

Run: `npm test -- src/features/galaxy/layout.test.ts`

Expected: PASS

- [ ] **Step 5: Commit the pure layout implementation**

```bash
git add client/src/features/galaxy/layout.ts client/src/features/galaxy/layout.test.ts
git commit -m "feat: map diary artifacts onto an s-curve spine"
```

## Task 3: Lock React overlay behavior against the new path layout

**Files:**
- Modify: `client/src/features/galaxy/GalaxyView.test.tsx`
- Modify: `client/src/features/galaxy/GalaxyView.tsx`
- Reference: `client/src/features/galaxy/layout.ts`

- [ ] **Step 1: Add a reusable out-of-order fixture in `GalaxyView.test.tsx`**

```ts
const entriesOutOfOrderByCreatedAt = [
  {
    id: "newest",
    artifactKind: "future-comet",
    createdAt: "2026-04-12T00:00:00.000Z",
    rawTranscript: "Newest transcript",
    memoryTitle: "Newest memory",
    emotionTag: "calm",
    futureMessage: "Future newest",
    reopenAt: "2026-05-12T00:00:00.000Z",
    sealedByGesture: false
  },
  {
    id: "oldest",
    artifactKind: "diary-star",
    createdAt: "2026-04-10T00:00:00.000Z",
    rawTranscript: "Oldest transcript",
    memoryTitle: "Oldest memory",
    emotionTag: "warm",
    futureMessage: "Future oldest",
    reopenAt: "2026-05-10T00:00:00.000Z",
    sealedByGesture: true
  },
  {
    id: "middle",
    artifactKind: "diary-star",
    createdAt: "2026-04-11T00:00:00.000Z",
    rawTranscript: "Middle transcript",
    memoryTitle: "Middle memory",
    emotionTag: "reflective",
    futureMessage: "Future middle",
    reopenAt: "2026-05-11T00:00:00.000Z",
    sealedByGesture: true
  }
] as const;
```

- [ ] **Step 2: Add a view-level test that proves artifact hit targets follow chronological `S`-curve positions**

```tsx
it("renders artifact hit targets from the sorted S-curve layout", () => {
  render(<GalaxyView entries={[...entriesOutOfOrderByCreatedAt] as any} mode="browsing" />);

  const oldest = screen.getByTestId("artifact-oldest");
  const newest = screen.getByTestId("artifact-newest");

  expect(Number.parseFloat(oldest.style.left)).toBeLessThan(Number.parseFloat(newest.style.left));
  expect(oldest.style.top).not.toBe(newest.style.top);
});
```

- [ ] **Step 3: Add a locked-label regression so overlay anchors still land on the moved nodes**

```tsx
it("keeps the locked label anchored to the locked artifact after S-curve remapping", () => {
  render(
    <GalaxyView
      entries={[...entriesOutOfOrderByCreatedAt] as any}
      mode="browsing"
      lockedEntryId="middle"
    />
  );

  const lockedLabel = screen.getByTestId("galaxy-locked-label");
  const lockedArtifact = screen.getByTestId("artifact-middle");

  expect(lockedLabel).toHaveTextContent("Middle memory");
  expect(lockedLabel.style.left).toBe(lockedArtifact.style.left);
});
```

- [ ] **Step 4: Run the GalaxyView test file to verify failure or mismatch before any fixes**

Run: `npm test -- src/features/galaxy/GalaxyView.test.tsx`

Expected: FAIL if current tests still assume input order or if `GalaxyView` state initialization does not stay aligned with the sorted nodes.

- [ ] **Step 5: Make the smallest `GalaxyView.tsx` adjustment needed to consume the sorted layout safely**

```ts
useEffect(() => {
  if (!activeId && stars.length) {
    setActiveId(stars[0].id);
    return;
  }

  if (activeId && !stars.some((star) => star.id === activeId)) {
    setActiveId(stars[0]?.id ?? null);
  }
}, [stars, activeId]);
```

If the existing effect already behaves correctly, keep `GalaxyView.tsx` unchanged and commit only the test updates.

- [ ] **Step 6: Run the GalaxyView suite again**

Run: `npm test -- src/features/galaxy/GalaxyView.test.tsx`

Expected: PASS

- [ ] **Step 7: Commit the overlay regression coverage**

```bash
git add client/src/features/galaxy/GalaxyView.tsx client/src/features/galaxy/GalaxyView.test.tsx
git commit -m "test: preserve galaxy overlays on s-curve layout"
```
## Task 4: Add `S`-spine atmosphere in the three.js stage

**Files:**
- Modify: `client/src/features/galaxy/ThreeGalaxyStage.tsx`
- Reference: `client/src/features/galaxy/layout.ts`
- Modify: `client/src/features/galaxy/threeGalaxyPhysics.test.ts`

- [ ] **Step 1: Add a focused regression in `threeGalaxyPhysics.test.ts` for nearest-artifact stability on non-grid positions**

```ts
it("still finds the nearest artifact when artifacts follow the S-curve spine", () => {
  const curvedArtifacts = [
    { id: "oldest", x: 96, y: 212, kind: "diary-star" as const },
    { id: "middle", x: 360, y: 122, kind: "diary-star" as const },
    { id: "newest", x: 648, y: 238, kind: "future-comet" as const }
  ];

  const nearest = findNearestArtifact(curvedArtifacts, { x: 350, y: 128 });

  expect(nearest?.id).toBe("middle");
});
```

- [ ] **Step 2: Run the targeted physics test file**

Run: `npm test -- src/features/galaxy/threeGalaxyPhysics.test.ts`

Expected: PASS or unchanged behavior, confirming the helper already tolerates curved coordinates before the stage visuals change.

- [ ] **Step 3: Add deterministic spine-curve and dust generation inside `ThreeGalaxyStage.tsx`**

```ts
const spineCurve = new THREE.CatmullRomCurve3(
  artifacts.map((artifact) => {
    const point = toScenePosition(artifact.x, artifact.y);
    return new THREE.Vector3(point.x, point.y, -8);
  })
);

const dustGeometry = new THREE.BufferGeometry();
const dustPositions = new Float32Array(180 * 3);
for (let index = 0; index < 180; index += 1) {
  const t = index / 179;
  const point = spineCurve.getPoint(t);
  const tangent = spineCurve.getTangent(t).normalize();
  const normal = new THREE.Vector3(-tangent.y, tangent.x, 0).multiplyScalar(((index % 5) - 2) * 6);
  dustPositions[index * 3] = point.x + normal.x;
  dustPositions[index * 3 + 1] = point.y + normal.y;
  dustPositions[index * 3 + 2] = point.z;
}
dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));

const dustMaterial = new THREE.PointsMaterial({
  map: textures.dust,
  size: 10,
  transparent: true,
  opacity: 0.22,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  color: "#bfe8ff"
});
const dustCloud = new THREE.Points(dustGeometry, dustMaterial);
scene.add(dustCloud);
```

- [ ] **Step 4: Add restrained neighbor-link and local path brightening effects**

```ts
const neighborPoints = artifacts.flatMap((artifact, index) => {
  if (index === artifacts.length - 1) {
    return [];
  }
  const start = toScenePosition(artifact.x, artifact.y);
  const end = toScenePosition(artifacts[index + 1].x, artifacts[index + 1].y);
  return [new THREE.Vector3(start.x, start.y, -6), new THREE.Vector3(end.x, end.y, -6)];
});

const pathLineMaterial = new THREE.LineBasicMaterial({
  color: "#7dd3fc",
  transparent: true,
  opacity: 0.18,
  blending: THREE.AdditiveBlending,
  depthTest: false
});
const pathLine = new THREE.LineSegments(
  new THREE.BufferGeometry().setFromPoints(neighborPoints),
  pathLineMaterial
);
scene.add(pathLine);
```

Inside the animation loop, brighten only when an active or locked artifact exists.

```ts
const emphasized = Boolean(lockedArtifactIdRef.current || activeArtifactIdRef.current);
pathLineMaterial.opacity = emphasized ? 0.3 : 0.18;
dustMaterial.opacity = emphasized ? 0.34 : 0.22;
```

- [ ] **Step 5: Run focused galaxy tests and build verification after the stage changes**

Run:

```bash
npm test -- src/features/galaxy/layout.test.ts src/features/galaxy/GalaxyView.test.tsx src/features/galaxy/threeGalaxyPhysics.test.ts
npm run build
```

Expected: PASS, with at most the existing Vite chunk-size warning.

- [ ] **Step 6: Commit the stage atmosphere update**

```bash
git add client/src/features/galaxy/ThreeGalaxyStage.tsx client/src/features/galaxy/threeGalaxyPhysics.test.ts client/src/features/galaxy/layout.ts client/src/features/galaxy/GalaxyView.tsx client/src/features/galaxy/GalaxyView.test.tsx
git commit -m "feat: render an s-curve galaxy spine"
```

## Task 5: Full regression and production verification

**Files:**
- Verify only; no planned source edits

- [ ] **Step 1: Run the focused regression suite**

Run:

```bash
npm test -- src/features/galaxy/layout.test.ts src/features/galaxy/GalaxyView.test.tsx src/app/AppShell.test.tsx src/features/galaxy/threeGalaxyPhysics.test.ts src/features/seal/gesture/poseLabel.test.ts
```

Expected: PASS

- [ ] **Step 2: Run the broader browse support tests**

Run:

```bash
npm test -- src/features/seal/SealGesture.test.tsx src/features/seal/gesture/classifyHandPose.test.ts src/features/galaxy/layout.test.ts
```

Expected: PASS

- [ ] **Step 3: Confirm the worktree only contains the planned implementation set**

Run: `git status --short`

Expected: no accidental file changes beyond the intended galaxy layout and visual files.

## Self-Review

### Spec coverage

- Strict chronological ordering by `createdAt`: covered by Task 1 and Task 2.
- Single readable `S`-curve spine instead of the current grid: covered by Task 1 and Task 2.
- Small breathing offsets without breaking order: covered by Task 1 and Task 2.
- three.js path-oriented reinforcement rather than a competing structure: covered by Task 4.
- Existing browse, lock, open, and close semantics remain intact: covered by Task 3 and Task 5.

### Placeholder scan

- Removed vague “adjust visuals” wording in favor of concrete path dust, neighbor-link, and opacity changes.
- Every code-changing task includes exact file paths, code targets, and run commands.
- Added concrete fixture snippets so later tasks do not depend on undefined helpers.

### Type consistency

- `mapEntriesToStars` remains the public entry point for `GalaxyView` and `ThreeGalaxyStage`.
- `createdAt` is the only ordering source; `reopenAt` remains metadata only.
- `activeArtifactId` and `lockedArtifactId` stay presentation concerns and do not affect the underlying chronological layout.
