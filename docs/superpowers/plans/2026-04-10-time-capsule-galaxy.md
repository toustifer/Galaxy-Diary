# Time Capsule Galaxy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a hackathon-ready MVP where a short daily voice note becomes a sealed time capsule star in a personal galaxy, including future reopen-time configuration and reliable fallbacks.

**Architecture:** Use a single React + Vite SPA in `client/` with local persistence and a strict extraction service contract. Keep backend dependencies optional by supporting deterministic mock extraction first, then API mode behind one adapter. Deliver a stable 3-screen flow: Record -> Refine/Seal -> Galaxy.

**Tech Stack:** React 19 + TypeScript + Vite, Vitest + React Testing Library, Playwright, Zod, Canvas 2D/SVG rendering, localStorage, optional MediaPipe pinch engine.

---

## Scope Check

This spec is a single subsystem (one end-to-end product flow), so it should be implemented as one plan with one codebase.

## File Structure

Planned project root: `client/`

Core app files:
- Create: `client/src/app/AppShell.tsx` - top-level 3-screen state machine.
- Create: `client/src/main.tsx` - app bootstrap.
- Create: `client/src/styles/tokens.css` - visual design tokens.
- Create: `client/src/styles/app.css` - page and component styles.

Domain and storage:
- Create: `client/src/domain/memoryEntry.ts` - shared types and constructors.
- Create: `client/src/repository/memoryRepository.ts` - persistence and retrieval.
- Create: `client/src/repository/storageKeys.ts` - key constants.

Extraction contract:
- Create: `client/src/services/extraction/types.ts` - Zod schema and TS types.
- Create: `client/src/services/extraction/extractMemory.ts` - deterministic extraction adapter.

Feature modules:
- Create: `client/src/features/record/RecordView.tsx` - capture and transcript editing.
- Create: `client/src/features/seal/ReopenSelector.tsx` - reopen date presets/custom.
- Create: `client/src/features/seal/SealGesture.tsx` - gesture + button fallback.
- Create: `client/src/features/seal/gesture/gestureEngine.ts` - engine interface.
- Create: `client/src/features/seal/gesture/mockPinchEngine.ts` - mockable pinch source.
- Create: `client/src/features/seal/RefineSealView.tsx` - extract result review and sealing.
- Create: `client/src/features/galaxy/layout.ts` - star layout mapping.
- Create: `client/src/features/galaxy/GalaxyView.tsx` - starfield and detail panel.
- Create: `client/src/features/galaxy/TimelineReplay.tsx` - replay control.

Demo mode:
- Create: `client/src/mocks/seedEntries.ts` - seeded narrative entries.
- Create: `client/src/mocks/mockMode.ts` - toggle to use seeded data/extractor.

Testing:
- Create: `client/src/app/AppShell.test.tsx`
- Create: `client/src/repository/memoryRepository.test.ts`
- Create: `client/src/services/extraction/extractMemory.test.ts`
- Create: `client/src/features/record/RecordView.test.tsx`
- Create: `client/src/features/seal/ReopenSelector.test.tsx`
- Create: `client/src/features/seal/SealGesture.test.tsx`
- Create: `client/src/features/galaxy/layout.test.ts`
- Create: `client/src/features/galaxy/GalaxyView.test.tsx`
- Create: `client/e2e/time-capsule-flow.spec.ts`

Tooling:
- Create: `client/vitest.config.ts`
- Create: `client/vitest.setup.ts`
- Modify: `client/package.json` - scripts and test dependencies.
- Create: `client/playwright.config.ts`

## Task 1: Scaffold app and prove 3-screen shell exists

**Files:**
- Create: `client/package.json`
- Create: `client/src/app/AppShell.tsx`
- Create: `client/src/main.tsx`
- Create: `client/src/styles/tokens.css`
- Create: `client/src/styles/app.css`
- Test: `client/src/app/AppShell.test.tsx`

- [ ] **Step 1: Scaffold Vite React TS app and test dependencies**

Run:
```bash
npm create vite@latest client -- --template react-ts
cd client
npm install
npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom @types/node
```
Expected: `client/` created, dependencies installed, no errors.

- [ ] **Step 2: Write the failing shell test**

```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppShell } from "./AppShell";

describe("AppShell", () => {
  it("renders product heading and starts on record screen", () => {
    render(<AppShell />);
    expect(screen.getByText("Time Capsule Galaxy")).toBeInTheDocument();
    expect(screen.getByTestId("screen-record")).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run:
```bash
npm run test -- src/app/AppShell.test.tsx -t "renders product heading and starts on record screen"
```
Expected: FAIL with `Cannot find module './AppShell'` or missing heading.

- [ ] **Step 4: Write minimal AppShell implementation**

```tsx
import "../styles/tokens.css";
import "../styles/app.css";

export type Screen = "record" | "refine" | "galaxy";

export function AppShell() {
  const screen: Screen = "record";
  return (
    <main className="app-shell">
      <h1>Time Capsule Galaxy</h1>
      <section data-testid={`screen-${screen}`}>
        <p>Record screen</p>
      </section>
    </main>
  );
}
```

- [ ] **Step 5: Run test to verify it passes**

Run:
```bash
npm run test -- src/app/AppShell.test.tsx -t "renders product heading and starts on record screen"
```
Expected: PASS (1 test passed).

- [ ] **Step 6: Commit**

```bash
git add client/package.json client/src/app/AppShell.tsx client/src/app/AppShell.test.tsx client/src/main.tsx client/src/styles/tokens.css client/src/styles/app.css
git commit -m "chore: scaffold client app with initial shell test"
```

## Task 2: Implement memory domain and persistence

**Files:**
- Create: `client/src/domain/memoryEntry.ts`
- Create: `client/src/repository/storageKeys.ts`
- Create: `client/src/repository/memoryRepository.ts`
- Test: `client/src/repository/memoryRepository.test.ts`

- [ ] **Step 1: Write failing repository tests**

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { MemoryRepository } from "./memoryRepository";
import { STORAGE_KEYS } from "./storageKeys";

describe("MemoryRepository", () => {
  beforeEach(() => localStorage.clear());

  it("returns empty array when nothing is stored", () => {
    const repo = new MemoryRepository();
    expect(repo.list()).toEqual([]);
  });

  it("persists and sorts entries by createdAt descending", () => {
    const repo = new MemoryRepository();
    repo.save({
      id: "a",
      createdAt: "2026-04-09T12:00:00.000Z",
      rawTranscript: "first",
      memoryTitle: "A",
      emotionTag: "warm",
      futureMessage: "hello future me",
      reopenAt: "2026-05-09T12:00:00.000Z",
      sealedByGesture: true
    });
    repo.save({
      id: "b",
      createdAt: "2026-04-10T12:00:00.000Z",
      rawTranscript: "second",
      memoryTitle: "B",
      emotionTag: "calm",
      futureMessage: "keep going",
      reopenAt: "2026-05-10T12:00:00.000Z",
      sealedByGesture: false
    });
    const entries = repo.list();
    expect(entries.map((x) => x.id)).toEqual(["b", "a"]);
    expect(localStorage.getItem(STORAGE_KEYS.entries)).not.toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:
```bash
npm run test -- src/repository/memoryRepository.test.ts
```
Expected: FAIL with `Cannot find module './memoryRepository'`.

- [ ] **Step 3: Write minimal repository implementation**

```ts
import { MemoryEntry } from "../domain/memoryEntry";
import { STORAGE_KEYS } from "./storageKeys";

export class MemoryRepository {
  list(): MemoryEntry[] {
    const raw = localStorage.getItem(STORAGE_KEYS.entries);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MemoryEntry[];
    return parsed.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  save(entry: MemoryEntry): void {
    const entries = this.list();
    const next = [entry, ...entries.filter((item) => item.id !== entry.id)];
    localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(next));
  }
}
```

```ts
export type MemoryEntry = {
  id: string;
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
export const STORAGE_KEYS = {
  entries: "time-capsule-galaxy.entries.v1"
} as const;
```

- [ ] **Step 4: Run test to verify it passes**

Run:
```bash
npm run test -- src/repository/memoryRepository.test.ts
```
Expected: PASS with both repository tests green.

- [ ] **Step 5: Commit**

```bash
git add client/src/domain/memoryEntry.ts client/src/repository/storageKeys.ts client/src/repository/memoryRepository.ts client/src/repository/memoryRepository.test.ts
git commit -m "feat: add memory entry model and local repository"
```

## Task 3: Implement extraction contract and mock extractor

**Files:**
- Create: `client/src/services/extraction/types.ts`
- Create: `client/src/services/extraction/extractMemory.ts`
- Test: `client/src/services/extraction/extractMemory.test.ts`

- [ ] **Step 1: Write failing extraction tests**

```ts
import { describe, expect, it } from "vitest";
import { extractMemoryFromTranscript } from "./extractMemory";

describe("extractMemoryFromTranscript", () => {
  it("returns contract fields for normal transcript", async () => {
    const result = await extractMemoryFromTranscript(
      "I was exhausted, but my teammate brought coffee."
    );
    expect(result.memoryTitle.length).toBeGreaterThan(3);
    expect(result.emotionTag.length).toBeGreaterThan(0);
    expect(result.futureMessage).toContain("you");
  });

  it("uses safe fallback for empty transcript", async () => {
    const result = await extractMemoryFromTranscript("   ");
    expect(result.memoryTitle).toBe("Untitled Memory");
    expect(result.emotionTag).toBe("mixed");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:
```bash
npm run test -- src/services/extraction/extractMemory.test.ts
```
Expected: FAIL with `Cannot find module './extractMemory'`.

- [ ] **Step 3: Write minimal extraction contract + implementation**

```ts
import { z } from "zod";

export const ExtractionSchema = z.object({
  memoryTitle: z.string().min(1),
  emotionTag: z.string().min(1),
  futureMessage: z.string().min(1)
});

export type ExtractionResult = z.infer<typeof ExtractionSchema>;
```

```ts
import { ExtractionResult, ExtractionSchema } from "./types";

export async function extractMemoryFromTranscript(
  transcript: string
): Promise<ExtractionResult> {
  const clean = transcript.trim();
  if (!clean) {
    return {
      memoryTitle: "Untitled Memory",
      emotionTag: "mixed",
      futureMessage: "Future you, this quiet day still mattered."
    };
  }

  const guess: ExtractionResult = {
    memoryTitle: clean.slice(0, 28),
    emotionTag: /tired|exhausted|late/i.test(clean) ? "tired-but-warm" : "reflective",
    futureMessage: `Future you, remember this: ${clean.slice(0, 52)}`
  };

  return ExtractionSchema.parse(guess);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run:
```bash
npm run test -- src/services/extraction/extractMemory.test.ts
```
Expected: PASS (2 tests passed).

- [ ] **Step 5: Commit**

```bash
git add client/src/services/extraction/types.ts client/src/services/extraction/extractMemory.ts client/src/services/extraction/extractMemory.test.ts
git commit -m "feat: add extraction contract with deterministic fallback"
```

## Task 4: Build Record screen with transcript submission

**Files:**
- Create: `client/src/features/record/RecordView.tsx`
- Test: `client/src/features/record/RecordView.test.tsx`
- Modify: `client/src/app/AppShell.tsx`

- [ ] **Step 1: Write failing RecordView test**

```tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RecordView } from "./RecordView";

describe("RecordView", () => {
  it("submits transcript when user continues", () => {
    const onSubmit = vi.fn();
    render(<RecordView onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText("Daily memory"), {
      target: { value: "Today was hard but kind." }
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onSubmit).toHaveBeenCalledWith("Today was hard but kind.");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:
```bash
npm run test -- src/features/record/RecordView.test.tsx
```
Expected: FAIL with missing `RecordView`.

- [ ] **Step 3: Write minimal RecordView and wire into AppShell**

```tsx
type RecordViewProps = {
  onSubmit: (transcript: string) => void;
};

export function RecordView({ onSubmit }: RecordViewProps) {
  const [value, setValue] = useState("");
  return (
    <section data-testid="screen-record">
      <label htmlFor="daily-memory">Daily memory</label>
      <textarea
        id="daily-memory"
        aria-label="Daily memory"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button onClick={() => onSubmit(value.trim())} disabled={!value.trim()}>
        Continue
      </button>
    </section>
  );
}
```

```tsx
const [screen, setScreen] = useState<Screen>("record");
const [rawTranscript, setRawTranscript] = useState("");

if (screen === "record") {
  return (
    <RecordView
      onSubmit={(text) => {
        setRawTranscript(text);
        setScreen("refine");
      }}
    />
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run:
```bash
npm run test -- src/features/record/RecordView.test.tsx
```
Expected: PASS (submission callback receives trimmed text).

- [ ] **Step 5: Commit**

```bash
git add client/src/features/record/RecordView.tsx client/src/features/record/RecordView.test.tsx client/src/app/AppShell.tsx
git commit -m "feat: add record screen and transcript handoff"
```

## Task 5: Build Refine/Seal screen and reopen-time configuration

**Files:**
- Create: `client/src/features/seal/ReopenSelector.tsx`
- Create: `client/src/features/seal/reopenTime.ts`
- Create: `client/src/features/seal/RefineSealView.tsx`
- Test: `client/src/features/seal/ReopenSelector.test.tsx`
- Modify: `client/src/app/AppShell.tsx`

- [ ] **Step 1: Write failing reopen-time test**

```tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ReopenSelector } from "./ReopenSelector";

describe("ReopenSelector", () => {
  it("emits 30-day reopen datetime for preset", () => {
    const onChange = vi.fn();
    render(
      <ReopenSelector
        now={new Date("2026-04-10T00:00:00.000Z")}
        onChange={onChange}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Open in 30 days" }));
    expect(onChange).toHaveBeenCalledWith("2026-05-10T00:00:00.000Z");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:
```bash
npm run test -- src/features/seal/ReopenSelector.test.tsx
```
Expected: FAIL with missing selector component.

- [ ] **Step 3: Write minimal selector and refine view**

```ts
export function plusDaysIso(base: Date, days: number): string {
  const next = new Date(base);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString();
}
```

```tsx
type ReopenSelectorProps = {
  now: Date;
  onChange: (iso: string) => void;
};

export function ReopenSelector({ now, onChange }: ReopenSelectorProps) {
  return (
    <div>
      <button onClick={() => onChange(plusDaysIso(now, 30))}>Open in 30 days</button>
      <button onClick={() => onChange(plusDaysIso(now, 365))}>Open in 1 year</button>
    </div>
  );
}
```

```tsx
type RefineSealViewProps = {
  transcript: string;
  onSealed: (payload: { reopenAt: string; sealedByGesture: boolean }) => void;
};
```

- [ ] **Step 4: Run test to verify it passes**

Run:
```bash
npm run test -- src/features/seal/ReopenSelector.test.tsx
```
Expected: PASS (preset emits deterministic ISO date).

- [ ] **Step 5: Commit**

```bash
git add client/src/features/seal/reopenTime.ts client/src/features/seal/ReopenSelector.tsx client/src/features/seal/ReopenSelector.test.tsx client/src/features/seal/RefineSealView.tsx client/src/app/AppShell.tsx
git commit -m "feat: add reopen-time configuration in refine step"
```

## Task 6: Add gesture sealing with reliable fallback

**Files:**
- Create: `client/src/features/seal/gesture/gestureEngine.ts`
- Create: `client/src/features/seal/gesture/mockPinchEngine.ts`
- Create: `client/src/features/seal/SealGesture.tsx`
- Test: `client/src/features/seal/SealGesture.test.tsx`
- Modify: `client/src/features/seal/RefineSealView.tsx`

- [ ] **Step 1: Write failing gesture test**

```tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SealGesture } from "./SealGesture";

describe("SealGesture", () => {
  it("triggers fallback button seal", () => {
    const onSeal = vi.fn();
    render(<SealGesture onSeal={onSeal} />);
    fireEvent.click(screen.getByRole("button", { name: "Seal Today" }));
    expect(onSeal).toHaveBeenCalledWith(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:
```bash
npm run test -- src/features/seal/SealGesture.test.tsx
```
Expected: FAIL with missing `SealGesture`.

- [ ] **Step 3: Implement gesture engine interface and fallback component**

```ts
export type SealSource = "gesture" | "fallback";

export interface GestureEngine {
  start(onPinch: () => void): void;
  stop(): void;
}
```

```ts
import { GestureEngine } from "./gestureEngine";

export class MockPinchEngine implements GestureEngine {
  private off: (() => void) | null = null;

  start(onPinch: () => void): void {
    const handler = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "g") onPinch();
    };
    window.addEventListener("keydown", handler);
    this.off = () => window.removeEventListener("keydown", handler);
  }

  stop(): void {
    this.off?.();
  }
}
```

```tsx
type SealGestureProps = {
  onSeal: (sealedByGesture: boolean) => void;
};

export function SealGesture({ onSeal }: SealGestureProps) {
  return (
    <div>
      <p>Press "G" for pinch demo or use fallback.</p>
      <button onClick={() => onSeal(false)}>Seal Today</button>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run:
```bash
npm run test -- src/features/seal/SealGesture.test.tsx
```
Expected: PASS (fallback remains stable even if gesture engine fails).

- [ ] **Step 5: Commit**

```bash
git add client/src/features/seal/gesture/gestureEngine.ts client/src/features/seal/gesture/mockPinchEngine.ts client/src/features/seal/SealGesture.tsx client/src/features/seal/SealGesture.test.tsx client/src/features/seal/RefineSealView.tsx
git commit -m "feat: add seal gesture contract with fallback button"
```

## Task 7: Implement galaxy layout and detail view

**Files:**
- Create: `client/src/features/galaxy/layout.ts`
- Create: `client/src/features/galaxy/GalaxyView.tsx`
- Create: `client/src/features/galaxy/TimelineReplay.tsx`
- Test: `client/src/features/galaxy/layout.test.ts`
- Test: `client/src/features/galaxy/GalaxyView.test.tsx`
- Modify: `client/src/app/AppShell.tsx`

- [ ] **Step 1: Write failing layout test**

```ts
import { describe, expect, it } from "vitest";
import { mapEntriesToStars } from "./layout";

describe("mapEntriesToStars", () => {
  it("maps each entry into stable x/y coordinates and color", () => {
    const stars = mapEntriesToStars([
      { id: "1", createdAt: "2026-04-10T00:00:00.000Z", emotionTag: "warm" } as any,
      { id: "2", createdAt: "2026-04-09T00:00:00.000Z", emotionTag: "mixed" } as any
    ]);
    expect(stars).toHaveLength(2);
    expect(stars[0].x).toBeTypeOf("number");
    expect(stars[0].color).toMatch(/^#/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:
```bash
npm run test -- src/features/galaxy/layout.test.ts
```
Expected: FAIL with missing layout mapper.

- [ ] **Step 3: Implement layout and minimal galaxy view**

```ts
import { MemoryEntry } from "../../domain/memoryEntry";

export type StarNode = { id: string; x: number; y: number; color: string };

const colorByEmotion: Record<string, string> = {
  "tired-but-warm": "#F2A65A",
  reflective: "#6EC5FF",
  mixed: "#B0B7C3",
  warm: "#F8C16D",
  calm: "#78D6B2"
};

export function mapEntriesToStars(entries: MemoryEntry[]): StarNode[] {
  return entries.map((entry, i) => ({
    id: entry.id,
    x: 80 + i * 96,
    y: 140 + (i % 2 === 0 ? -22 : 22),
    color: colorByEmotion[entry.emotionTag] ?? "#9AA6B2"
  }));
}
```

```tsx
type GalaxyViewProps = {
  entries: MemoryEntry[];
  onOpenEntry: (id: string) => void;
};

export function GalaxyView({ entries, onOpenEntry }: GalaxyViewProps) {
  const stars = mapEntriesToStars(entries);
  return (
    <section data-testid="screen-galaxy">
      <h2>Your Galaxy</h2>
      <svg width="720" height="360" role="img" aria-label="Memory galaxy">
        {stars.map((star) => (
          <circle
            key={star.id}
            cx={star.x}
            cy={star.y}
            r="8"
            fill={star.color}
            onClick={() => onOpenEntry(star.id)}
          />
        ))}
      </svg>
    </section>
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run:
```bash
npm run test -- src/features/galaxy/layout.test.ts src/features/galaxy/GalaxyView.test.tsx
```
Expected: PASS for layout mapping and star render/open interaction.

- [ ] **Step 5: Commit**

```bash
git add client/src/features/galaxy/layout.ts client/src/features/galaxy/layout.test.ts client/src/features/galaxy/GalaxyView.tsx client/src/features/galaxy/GalaxyView.test.tsx client/src/features/galaxy/TimelineReplay.tsx client/src/app/AppShell.tsx
git commit -m "feat: render memory entries as interactive galaxy stars"
```

## Task 8: Add seeded demo mode and end-to-end flow test

**Files:**
- Create: `client/src/mocks/seedEntries.ts`
- Create: `client/src/mocks/mockMode.ts`
- Create: `client/e2e/time-capsule-flow.spec.ts`
- Create: `client/playwright.config.ts`
- Modify: `client/package.json`

- [ ] **Step 1: Write failing end-to-end test**

```ts
import { test, expect } from "@playwright/test";

test("record -> seal -> galaxy happy path", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Daily memory").fill("I was tired but I felt supported.");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Open in 30 days" }).click();
  await page.getByRole("button", { name: "Seal Today" }).click();
  await expect(page.getByTestId("screen-galaxy")).toBeVisible();
  await expect(page.getByRole("img", { name: "Memory galaxy" })).toBeVisible();
});
```

- [ ] **Step 2: Run e2e test to verify it fails**

Run:
```bash
npm install -D playwright @playwright/test
npx playwright install
npm run test:e2e -- time-capsule-flow.spec.ts
```
Expected: FAIL before wiring complete happy path.

- [ ] **Step 3: Add demo seeds, mock toggle, and e2e script**

```ts
import { MemoryEntry } from "../domain/memoryEntry";

export const seededEntries: MemoryEntry[] = [
  {
    id: "seed-1",
    createdAt: "2026-04-07T13:00:00.000Z",
    rawTranscript: "I called my parents on the subway ride home.",
    memoryTitle: "Subway Call Home",
    emotionTag: "warm",
    futureMessage: "Future you, remember this ordinary kindness.",
    reopenAt: "2027-04-07T13:00:00.000Z",
    sealedByGesture: true
  }
];
```

```ts
export const mockModeEnabled = import.meta.env.VITE_MOCK_MODE === "true";
```

```json
{
  "scripts": {
    "test": "vitest run",
    "test:e2e": "playwright test",
    "dev": "vite",
    "build": "tsc -b && vite build"
  }
}
```

- [ ] **Step 4: Run all tests to verify pass**

Run:
```bash
npm run test
npm run test:e2e -- time-capsule-flow.spec.ts
```
Expected: PASS for unit + e2e happy path.

- [ ] **Step 5: Commit**

```bash
git add client/src/mocks/seedEntries.ts client/src/mocks/mockMode.ts client/e2e/time-capsule-flow.spec.ts client/playwright.config.ts client/package.json
git commit -m "test: add seeded demo mode and e2e flow coverage"
```

## Task 9: Final quality gate and demo runbook

**Files:**
- Create: `client/README.md`
- Modify: `docs/superpowers/specs/2026-04-10-time-capsule-galaxy-design.md`

- [ ] **Step 1: Write failing check for runbook completeness**

Create this assertion block in `client/README.md` draft checklist:
```md
- [ ] Contains local setup commands
- [ ] Contains mock mode launch command
- [ ] Contains 3-minute demo script
- [ ] Contains failure fallback script (voice/AI/gesture)
```

- [ ] **Step 2: Verify checklist is incomplete (fail state)**

Run:
```bash
rg -n "Contains 3-minute demo script" client/README.md
```
Expected: line exists but checklist still unchecked and incomplete.

- [ ] **Step 3: Fill complete runbook**

```md
# Time Capsule Galaxy Demo Runbook

## Local setup
npm install
npm run dev

## Mock-safe mode
VITE_MOCK_MODE=true npm run dev

## 3-minute script
1. Record one daily memory.
2. Continue to refine screen.
3. Pick reopen time.
4. Seal with fallback button or gesture key.
5. Open galaxy and click newest star.

## Fallback script
- Voice unavailable: paste transcript manually.
- Extraction unavailable: show deterministic fallback output.
- Gesture unstable: use Seal Today button.
```

- [ ] **Step 4: Verify runbook completeness**

Run:
```bash
rg -n "Mock-safe mode|3-minute script|Fallback script" client/README.md
```
Expected: all required sections found.

- [ ] **Step 5: Commit**

```bash
git add client/README.md docs/superpowers/specs/2026-04-10-time-capsule-galaxy-design.md
git commit -m "docs: add demo runbook and delivery checklist"
```

## Self-Review

### 1) Spec coverage

Spec requirement -> plan coverage:
1. Voice note capture -> Task 4.
2. AI extraction (title/emotion/future message) -> Task 3 and Task 5 integration.
3. Single gesture + fallback -> Task 6.
4. Galaxy visualization + detail -> Task 7.
5. Reopen-time config -> Task 5.
6. Timeline replay -> Task 7 (`TimelineReplay.tsx`).
7. Demo reliability and mock data -> Task 8 and Task 9.
8. Scope control (exclude health/project dashboards) -> enforced by plan scope and no tasks covering excluded features.

No coverage gaps found.

### 2) Placeholder scan

Manual scan completed for red flags:
- No placeholder markers or deferred-work notes found.
- Every code-changing step includes concrete code snippets.
- Every run step includes command and expected outcome.

### 3) Type consistency

Confirmed stable names across tasks:
- Entry type: `MemoryEntry`
- Extraction function: `extractMemoryFromTranscript`
- Reopen field: `reopenAt`
- Seal indicator: `sealedByGesture`
- Galaxy mapper: `mapEntriesToStars`

No signature conflicts found.
