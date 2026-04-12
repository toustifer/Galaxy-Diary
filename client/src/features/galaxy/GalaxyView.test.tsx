import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { MemoryEntry } from "../../domain/memoryEntry";
import { GalaxyView } from "./GalaxyView";
import {
  GALAXY_STAGE_HEIGHT,
  GALAXY_STAGE_WIDTH,
  mapEntriesToStars
} from "./layout";

describe("GalaxyView", () => {
  const entries: MemoryEntry[] = [
    {
      id: "alpha",
      artifactKind: "diary-star",
      createdAt: "2026-04-10T00:00:00.000Z",
      rawTranscript: "Alpha story",
      memoryTitle: "Alpha star",
      emotionTag: "warm",
      futureMessage: "Future you, keep shining.",
      reopenAt: "2026-05-10T00:00:00.000Z",
      sealedByGesture: true
    },
    {
      id: "beta",
      artifactKind: "future-comet",
      createdAt: "2026-04-09T00:00:00.000Z",
      rawTranscript: "Beta story",
      memoryTitle: "Beta star",
      emotionTag: "calm",
      futureMessage: "Future you, stay calm.",
      reopenAt: "2026-05-09T00:00:00.000Z",
      sealedByGesture: false
    }
  ];

  const entriesOutOfOrderByCreatedAt: MemoryEntry[] = [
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
  ];

  it("renders stars and detail panel", () => {
    render(<GalaxyView entries={entries as any} />);
    expect(screen.getByTestId("screen-galaxy")).toBeInTheDocument();
    expect(screen.getByTestId("galaxy-camera-video")).toBeInTheDocument();
    expect(screen.getByTestId("galaxy-three-layer")).toBeInTheDocument();
    expect(screen.getByText("Beta star")).toBeInTheDocument();
    expect(screen.getByTestId("timeline-replay")).toBeInTheDocument();
    expect(screen.getByTestId("galaxy-draft-hint")).toHaveTextContent("你的文字会像字幕一样漂浮在银河里。");
  });

  it("calls onEntrySelect when a star is clicked", () => {
    const onEntrySelect = vi.fn();
    render(<GalaxyView entries={entries as any} onEntrySelect={onEntrySelect} />);
    const circle = screen.getByTestId("star-alpha");
    fireEvent.click(circle);
    expect(onEntrySelect).toHaveBeenCalledWith(
      expect.objectContaining({ id: "alpha", memoryTitle: "Alpha star" })
    );
  });

  it("shows draft text as floating sentence fragments", () => {
    render(<GalaxyView entries={entries as any} draftText="今晚的风有点温柔。路灯也没有那么冷。城市安静了一点。" />);
    expect(screen.getByTestId("galaxy-draft-text-0")).toHaveTextContent("今晚的风有点温柔。");
    expect(screen.getByTestId("galaxy-draft-text-1")).toHaveTextContent("路灯也没有那么冷。");
    expect(screen.getByTestId("galaxy-draft-text-2")).toHaveTextContent("城市安静了一点。");
    expect(screen.getByTestId("galaxy-canvas").className).toContain("galaxy-view__canvas--composing");
  });

  it("shows a voice badge and aura while listening", () => {
    render(<GalaxyView entries={entries as any} voiceState="listening" />);
    expect(screen.getByTestId("galaxy-voice-badge")).toHaveTextContent("正在聆听");
    expect(screen.getByTestId("galaxy-canvas").className).toContain("galaxy-view__canvas--voice-active");
  });

  it("renders hand landmarks on top of the camera layer", () => {
    render(
      <GalaxyView
        entries={entries as any}
        gestureTelemetry={{
          source: "mediapipe",
          state: "tracking",
          at: Date.now(),
          landmarks: Array.from({ length: 21 }, (_, index) => ({
            x: 0.2 + index * 0.01,
            y: 0.15 + index * 0.01
          }))
        }}
      />
    );
    expect(screen.getByTestId("galaxy-three-layer")).toBeInTheDocument();
  });

  it("renders side-by-side targets during type selection", () => {
    render(
      <GalaxyView
        entries={entries}
        draftText="留给未来的信"
        mode="type-selection"
        selectedTarget="diary-star"
      />
    );

    expect(screen.getByTestId("galaxy-selection-targets")).toBeInTheDocument();
    expect(screen.getByTestId("selection-target-diary-star")).toHaveAttribute("data-active", "true");
    expect(screen.getByTestId("selection-target-future-comet")).toHaveAttribute("data-active", "false");
  });

  it("selects the mirrored side target when pinch happens during type selection", () => {
    const onTargetHover = vi.fn();
    render(
      <GalaxyView
        entries={entries}
        mode="type-selection"
        selectedTarget="diary-star"
        onTargetHover={onTargetHover}
        gestureTelemetry={{
          source: "mediapipe",
          state: "tracking",
          pose: "pinch",
          at: Date.now(),
          landmarks: Array.from({ length: 21 }, (_, index) => ({
            x: index === 4 ? 0.22 : index === 8 ? 0.26 : 0.5,
            y: 0.3
          }))
        }}
      />
    );

    expect(onTargetHover).toHaveBeenCalledWith("future-comet");
  });

  it("renders a comet node differently from a diary star", () => {
    render(<GalaxyView entries={entries} mode="browsing" />);

    expect(screen.getByTestId("artifact-alpha")).toHaveAttribute("data-kind", "diary-star");
    expect(screen.getByTestId("artifact-beta")).toHaveAttribute("data-kind", "future-comet");
  });

  it("renders artifact hit targets from the sorted S-curve layout", () => {
    const mappedStars = mapEntriesToStars(entriesOutOfOrderByCreatedAt);

    render(<GalaxyView entries={entriesOutOfOrderByCreatedAt} mode="browsing" />);

    expect(mappedStars.map((star) => star.id)).toEqual(["oldest", "middle", "newest"]);

    mappedStars.forEach((star) => {
      expect(screen.getByTestId(`artifact-${star.id}`)).toHaveStyle({
        left: `${(star.x / GALAXY_STAGE_WIDTH) * 100}%`,
        top: `${(star.y / GALAXY_STAGE_HEIGHT) * 100}%`
      });
    });
  });

  it("shows a floating label beside the locked artifact", () => {
    render(
      <GalaxyView
        entries={entries}
        mode="browsing"
        lockedEntryId="alpha"
      />
    );

    expect(screen.getByTestId("galaxy-locked-label")).toHaveTextContent("Alpha star");
    expect(screen.getByTestId("galaxy-locked-label")).toHaveTextContent("2026/05/10 00:00");
  });

  it("keeps the locked label anchored to the locked artifact after S-curve remapping", () => {
    render(
      <GalaxyView
        entries={entriesOutOfOrderByCreatedAt}
        mode="browsing"
        lockedEntryId="middle"
      />
    );

    const lockedLabel = screen.getByTestId("galaxy-locked-label");
    const lockedArtifact = screen.getByTestId("artifact-middle");

    expect(lockedLabel).toHaveTextContent("Middle memory");
    expect(lockedLabel).toHaveStyle({
      left: lockedArtifact.style.left,
      top: lockedArtifact.style.top
    });
  });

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

  it("shows opened artifact content without hiding the camera layer", () => {
    render(
      <GalaxyView
        entries={entries}
        mode="opened"
        openedEntryId="alpha"
      />
    );

    expect(screen.getByTestId("galaxy-camera-video")).toBeInTheDocument();
    expect(screen.getByTestId("galaxy-opened-artifact")).toBeInTheDocument();
    expect(screen.getByText("Alpha story")).toBeInTheDocument();
  });

  it("reports the nearest artifact while pointing", () => {
    const onHighlightedEntryChange = vi.fn();
    const alphaStar = mapEntriesToStars(entries).find((star) => star.id === "alpha");

    if (!alphaStar) {
      throw new Error("expected alpha star to exist in test fixture");
    }

    render(
      <GalaxyView
        entries={entries}
        mode="browsing"
        onHighlightedEntryChange={onHighlightedEntryChange}
        gestureTelemetry={{
          source: "mediapipe",
          state: "tracking",
          pose: "pointing",
          at: Date.now(),
          landmarks: Array.from({ length: 21 }, (_, index) => ({
            x: index === 8 ? 1 - alphaStar.x / GALAXY_STAGE_WIDTH : 0.5,
            y: index === 8 ? alphaStar.y / GALAXY_STAGE_HEIGHT : 0.5
          }))
        }}
      />
    );

    expect(onHighlightedEntryChange).toHaveBeenCalledWith("alpha");
  });
});
