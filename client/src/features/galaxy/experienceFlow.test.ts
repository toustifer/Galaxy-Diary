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
