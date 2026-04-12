import type { ArtifactKind } from "../../domain/memoryEntry";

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

export function reduceExperienceState(
  state: ExperienceState,
  action: ExperienceAction
): ExperienceState {
  switch (action.type) {
    case "draft-updated":
      return {
        ...state,
        draftText: action.value
      };

    case "voice-started":
      return {
        ...state,
        mode: "input-listening",
        openedEntryId: null
      };

    case "voice-stopped":
      return {
        ...state,
        mode: state.draftText.trim() ? "type-selection" : "browsing"
      };

    case "target-hovered":
      return {
        ...state,
        mode: "target-preview",
        selectedTarget: action.target
      };

    case "target-confirmed":
      if (!state.draftText.trim()) {
        return state;
      }
      return {
        ...state,
        mode: "transforming",
        pendingArtifactKind: state.selectedTarget
      };

    case "transform-finished":
      return {
        ...state,
        mode: "browsing",
        draftText: "",
        pendingArtifactKind: null,
        selectedTarget: "diary-star"
      };

    case "artifact-highlighted":
      return {
        ...state,
        highlightedEntryId: action.entryId
      };

    case "artifact-opened":
      if (!state.highlightedEntryId) {
        return state;
      }
      return {
        ...state,
        mode: "opened",
        openedEntryId: state.highlightedEntryId
      };

    case "artifact-closed":
      return {
        ...state,
        mode: "browsing",
        openedEntryId: null
      };

    case "reset-after-submit":
      return {
        ...createInitialExperienceState(),
        mode: "browsing"
      };

    default:
      return state;
  }
}
