import { describe, expect, it } from "vitest";
import {
  GALAXY_STAGE_HEIGHT,
  GALAXY_STAGE_WIDTH,
  mapEntriesToStars
} from "./layout";

describe("mapEntriesToStars", () => {
  it("exports the shared galaxy stage dimensions", () => {
    expect(GALAXY_STAGE_WIDTH).toBe(760);
    expect(GALAXY_STAGE_HEIGHT).toBe(360);
  });

  it("assigns deterministic coordinates and default colors", () => {
    const entries = [
      {
        id: "one",
        artifactKind: "diary-star",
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
        artifactKind: "future-comet",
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
    expect(stars[0].x).toBe(60);
    expect(stars[0].y).toBe(120);
    expect(stars[0].color).toBe("#F2A65A");
    expect(stars[0].kind).toBe("diary-star");
    expect(stars[0].x).toBeLessThan(GALAXY_STAGE_WIDTH);
    expect(stars[0].y).toBeLessThan(GALAXY_STAGE_HEIGHT);
    expect(stars[1].x).toBe(182);
    expect(stars[1].y).toBe(108);
    expect(stars[1].color).toBe("#9CA3AF");
    expect(stars[1].kind).toBe("future-comet");
    expect(stars[1].x).toBeLessThan(GALAXY_STAGE_WIDTH);
    expect(stars[1].y).toBeLessThan(GALAXY_STAGE_HEIGHT);
    expect(stars[1].rawTranscript).toBe("B");
  });
});
