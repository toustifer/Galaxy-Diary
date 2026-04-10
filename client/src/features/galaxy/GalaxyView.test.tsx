import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { MemoryEntry } from "../../domain/memoryEntry";
import { GalaxyView } from "./GalaxyView";

describe("GalaxyView", () => {
  const entries: MemoryEntry[] = [
    {
      id: "alpha",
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
      createdAt: "2026-04-09T00:00:00.000Z",
      rawTranscript: "Beta story",
      memoryTitle: "Beta star",
      emotionTag: "calm",
      futureMessage: "Future you, stay calm.",
      reopenAt: "2026-05-09T00:00:00.000Z",
      sealedByGesture: false
    }
  ];

  it("renders stars and detail panel", () => {
    render(<GalaxyView entries={entries as any} />);
    expect(screen.getByTestId("screen-galaxy")).toBeInTheDocument();
    expect(screen.getByText("Alpha star")).toBeInTheDocument();
    expect(screen.getByTestId("timeline-replay")).toBeInTheDocument();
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
});
