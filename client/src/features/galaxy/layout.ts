import type { MemoryEntry } from "../../domain/memoryEntry";

export type StarNode = {
  id: string;
  x: number;
  y: number;
  color: string;
  title: string;
  emotion: string;
  futureMessage: string;
  reopenAt: string;
};

const colorByEmotion: Record<string, string> = {
  "tired-but-warm": "#F2A65A",
  warm: "#FCD34D",
  calm: "#6EE7B7",
  reflective: "#93C5FD",
  mixed: "#A5B4FC"
};

export function mapEntriesToStars(entries: MemoryEntry[]): StarNode[] {
  return entries.map((entry, index) => {
    const col = index % 5;
    const row = Math.floor(index / 5);
    const spiralOffset = (index % 2) * 12;
    const x = 60 + col * 110 + spiralOffset;
    const y = 120 + row * 90 - spiralOffset;
    return {
      id: entry.id,
      x,
      y,
      color: colorByEmotion[entry.emotionTag] ?? "#9CA3AF",
      title: entry.memoryTitle,
      emotion: entry.emotionTag,
      futureMessage: entry.futureMessage,
      reopenAt: entry.reopenAt
    };
  });
}
