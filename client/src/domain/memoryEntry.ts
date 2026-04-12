export type ArtifactKind = "diary-star" | "future-comet";

export type MemoryEntry = {
  id: string;
  artifactKind: ArtifactKind;
  createdAt: string;
  rawTranscript: string;
  memoryTitle: string;
  emotionTag: string;
  futureMessage: string;
  reopenAt: string;
  sealedByGesture: boolean;
};
