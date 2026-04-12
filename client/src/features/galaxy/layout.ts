import type { MemoryEntry } from "../../domain/memoryEntry";

export const GALAXY_STAGE_WIDTH = 760;
export const GALAXY_STAGE_HEIGHT = 360;

export type StageArtifactNode = {
  id: string;
  kind: MemoryEntry["artifactKind"];
  x: number;
  y: number;
  color: string;
  title: string;
  emotion: string;
  futureMessage: string;
  reopenAt: string;
  rawTranscript: string;
};

export type StarNode = StageArtifactNode;

const colorByEmotion: Record<string, string> = {
  "tired-but-warm": "#F2A65A",
  warm: "#FCD34D",
  calm: "#6EE7B7",
  reflective: "#93C5FD",
  mixed: "#A5B4FC"
};

const HORIZONTAL_PADDING = 72;
const TOP_PADDING = 72;
const BOTTOM_PADDING = 68;
const SPINE_AMPLITUDE = 0.28;
const BREATHING_AMPLITUDE = 10;

function sampleSCurve(progress: number) {
  const usableWidth = GALAXY_STAGE_WIDTH - HORIZONTAL_PADDING * 2;
  const usableHeight = GALAXY_STAGE_HEIGHT - TOP_PADDING - BOTTOM_PADDING;
  const x = HORIZONTAL_PADDING + usableWidth * progress;
  const spineY =
    TOP_PADDING +
    usableHeight * (0.5 - SPINE_AMPLITUDE * Math.sin(progress * Math.PI * 2));
  const breathingOffset = Math.sin(progress * Math.PI * 6) * BREATHING_AMPLITUDE;

  return {
    x,
    y: spineY + breathingOffset
  };
}

export function mapEntriesToStars(entries: MemoryEntry[]): StageArtifactNode[] {
  const sortedEntries = entries
    .map((entry, originalIndex) => ({ entry, originalIndex }))
    .sort((left, right) => {
      const timeDelta =
        Date.parse(left.entry.createdAt) - Date.parse(right.entry.createdAt);
      return timeDelta !== 0 ? timeDelta : left.originalIndex - right.originalIndex;
    });

  return sortedEntries.map(({ entry }, index) => {
    const progress =
      sortedEntries.length === 1 ? 0.5 : index / (sortedEntries.length - 1);
    const position = sampleSCurve(progress);

    return {
      id: entry.id,
      kind: entry.artifactKind,
      x: position.x,
      y: position.y,
      color: colorByEmotion[entry.emotionTag] ?? "#9CA3AF",
      title: entry.memoryTitle,
      emotion: entry.emotionTag,
      futureMessage: entry.futureMessage,
      reopenAt: entry.reopenAt,
      rawTranscript: entry.rawTranscript
    };
  });
}
