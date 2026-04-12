import { describe, expect, it } from "vitest";
import {
  createArtifactRestState,
  findNearestArtifact,
  updateArtifactRepulsion
} from "./threeGalaxyPhysics";

const artifacts = [
  { id: "alpha", x: 80, y: 120, kind: "diary-star" as const },
  { id: "beta", x: 320, y: 180, kind: "future-comet" as const }
];

describe("threeGalaxyPhysics", () => {
  it("finds the nearest artifact to the fingertip", () => {
    const nearest = findNearestArtifact(artifacts, { x: 92, y: 128 });

    expect(nearest?.id).toBe("alpha");
  });

  it("still finds the nearest artifact when artifacts follow the S-curve spine", () => {
    const curvedArtifacts = [
      { id: "oldest", x: 96, y: 212, kind: "diary-star" as const },
      { id: "middle", x: 360, y: 122, kind: "diary-star" as const },
      { id: "newest", x: 648, y: 238, kind: "future-comet" as const }
    ];

    const nearest = findNearestArtifact(curvedArtifacts, { x: 350, y: 128 });

    expect(nearest?.id).toBe("middle");
  });

  it("pushes an artifact away from the fingertip inside the repulsion radius", () => {
    const state = createArtifactRestState(artifacts);
    const next = updateArtifactRepulsion(
      state,
      {
        fingertip: { x: 92, y: 128 },
        radius: 72,
        strength: 18,
        returnLerp: 0.12
      },
      artifacts
    );

    expect(next.alpha.offsetX).toBeLessThan(0);
    expect(next.alpha.offsetY).toBeLessThan(0);
    expect(next.alpha.glowBoost).toBeGreaterThan(0);
  });

  it("eases offsets back toward rest when the fingertip leaves", () => {
    const state = {
      alpha: { offsetX: 10, offsetY: -8, glowBoost: 0.4 },
      beta: { offsetX: 0, offsetY: 0, glowBoost: 0 }
    };

    const next = updateArtifactRepulsion(
      state,
      {
        fingertip: null,
        radius: 72,
        strength: 18,
        returnLerp: 0.25
      },
      artifacts
    );

    expect(next.alpha.offsetX).toBeLessThan(10);
    expect(next.alpha.offsetY).toBeGreaterThan(-8);
    expect(next.alpha.glowBoost).toBeLessThan(0.4);
  });
});
