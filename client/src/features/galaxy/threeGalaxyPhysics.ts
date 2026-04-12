export type ArtifactKind = "diary-star" | "future-comet";

export type ArtifactPoint = {
  id: string;
  x: number;
  y: number;
  kind: ArtifactKind;
};

export type ArtifactMotionState = Record<
  string,
  { offsetX: number; offsetY: number; glowBoost: number }
>;

export function createArtifactRestState(
  artifacts: ArtifactPoint[]
): ArtifactMotionState {
  return Object.fromEntries(
    artifacts.map((artifact) => [
      artifact.id,
      { offsetX: 0, offsetY: 0, glowBoost: 0 }
    ])
  );
}

export function findNearestArtifact(
  artifacts: ArtifactPoint[],
  fingertip: { x: number; y: number } | null
): ArtifactPoint | null {
  if (!fingertip || artifacts.length === 0) {
    return null;
  }

  return (
    artifacts
      .map((artifact) => ({
        artifact,
        distance: Math.hypot(
          artifact.x - fingertip.x,
          artifact.y - fingertip.y
        )
      }))
      .sort((a, b) => a.distance - b.distance)[0]?.artifact ?? null
  );
}

export function updateArtifactRepulsion(
  current: ArtifactMotionState,
  input: {
    fingertip: { x: number; y: number } | null;
    radius: number;
    strength: number;
    returnLerp: number;
  },
  artifacts: ArtifactPoint[]
): ArtifactMotionState {
  if (!input.fingertip) {
    return Object.fromEntries(
      Object.entries(current).map(([id, state]) => [
        id,
        {
          offsetX: state.offsetX * (1 - input.returnLerp),
          offsetY: state.offsetY * (1 - input.returnLerp),
          glowBoost: state.glowBoost * (1 - input.returnLerp)
        }
      ])
    );
  }

  const fingertip = input.fingertip;
  const nearest = findNearestArtifact(artifacts, input.fingertip);
  return Object.fromEntries(
    Object.entries(current).map(([id, state]) => {
      if (!nearest || nearest.id !== id) {
        return [
          id,
          {
            offsetX: state.offsetX * (1 - input.returnLerp),
            offsetY: state.offsetY * (1 - input.returnLerp),
            glowBoost: state.glowBoost * (1 - input.returnLerp)
          }
        ];
      }

      const dx = nearest.x - fingertip.x;
      const dy = nearest.y - fingertip.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const influence = Math.max(0, 1 - distance / input.radius);
      const push = input.strength * influence;

      return [
        id,
        {
          offsetX: (dx / distance) * push,
          offsetY: (dy / distance) * push,
          glowBoost: Math.min(1, influence)
        }
      ];
    })
  );
}
