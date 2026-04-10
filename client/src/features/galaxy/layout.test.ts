import { describe, expect, it } from "vitest";
import { mapEntriesToStars } from "./layout";

describe("mapEntriesToStars", () => {
  it("assigns deterministic coordinates and default colors", () => {
    const entries = [
      {
        id: "one",
        createdAt: "2026-04-10T00:00:00.000Z",
        rawTranscript: "A",
        memoryTitle: "A",
        emotionTag: "tired-but-warm",
        futureMessage: "F",
        reopenAt: "2026-05-01T00:00:00.000Z",
        sealedByGesture: true
      },
      {
        id: "two",
        createdAt: "2026-04-09T00:00:00.000Z",
        rawTranscript: "B",
        memoryTitle: "B",
        emotionTag: "unknown",
        futureMessage: "F",
        reopenAt: "2026-05-02T00:00:00.000Z",
        sealedByGesture: false
      }
    ];

    const stars = mapEntriesToStars(entries as any);
    expect(stars).toHaveLength(2);
    expect(stars[0].x).toBeGreaterThan(0);
    expect(stars[0].color).toBe("#F2A65A");
    expect(stars[1].color).toBe("#9CA3AF");
  });
});
