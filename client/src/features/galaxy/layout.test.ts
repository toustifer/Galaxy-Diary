import { describe, expect, it } from "vitest";
import {
  GALAXY_STAGE_HEIGHT,
  GALAXY_STAGE_WIDTH,
  mapEntriesToStars
} from "./layout";

function baseEntry(id: string, createdAt: string, emotionTag = "warm") {
  return {
    id,
    artifactKind: "diary-star" as const,
    createdAt,
    rawTranscript: `${id}-transcript`,
    memoryTitle: `${id}-title`,
    emotionTag,
    futureMessage: `${id}-future`,
    reopenAt: "2026-05-20T00:00:00.000Z",
    sealedByGesture: true
  };
}

describe("mapEntriesToStars", () => {
  it("exports the shared galaxy stage dimensions", () => {
    expect(GALAXY_STAGE_WIDTH).toBe(760);
    expect(GALAXY_STAGE_HEIGHT).toBe(360);
  });

  it("sorts entries by createdAt ascending before mapping them to stars", () => {
    const entries = [
      baseEntry("latest", "2026-04-12T12:00:00.000Z"),
      {
        ...baseEntry("oldest", "2026-04-10T08:00:00.000Z", "unknown"),
        artifactKind: "future-comet" as const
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

  it("maps artifacts onto one bounded S-shaped spine", () => {
    const entries = Array.from({ length: 7 }, (_, index) =>
      baseEntry(
        `entry-${index}`,
        `2026-04-${String(10 + index).padStart(2, "0")}T00:00:00.000Z`
      )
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
      baseEntry(
        `entry-${index}`,
        `2026-04-${String(10 + index).padStart(2, "0")}T00:00:00.000Z`
      )
    );

    const stars = mapEntriesToStars(entries as any);

    for (let index = 1; index < stars.length; index += 1) {
      expect(stars[index].x).toBeGreaterThan(stars[index - 1].x + 20);
    }
  });
});
