import type { MemoryEntry } from "../domain/memoryEntry";

export const seededEntries: MemoryEntry[] = [
  {
    id: "seed-1",
    artifactKind: "diary-star",
    createdAt: "2026-04-07T07:15:00.000Z",
    rawTranscript: "Morning commute, my neighbor shared his umbrella and we both smiled.",
    memoryTitle: "Shared umbrella start",
    emotionTag: "warm",
    futureMessage: "Future me, small kindnesses are everywhere if you look up.",
    reopenAt: "2026-05-07T07:15:00.000Z",
    sealedByGesture: true
  },
  {
    id: "seed-2",
    artifactKind: "future-comet",
    createdAt: "2026-04-08T21:42:00.000Z",
    rawTranscript: "Got a surprise call from my sister while brewing tea.",
    memoryTitle: "Sister call over tea",
    emotionTag: "calm",
    futureMessage: "Future me, remember this quiet warmth when things are hectic.",
    reopenAt: "2026-06-08T21:42:00.000Z",
    sealedByGesture: true
  }
];
