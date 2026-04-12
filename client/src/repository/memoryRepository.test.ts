import { beforeEach, describe, expect, it } from "vitest";
import { MemoryRepository } from "./memoryRepository";
import { STORAGE_KEYS } from "./storageKeys";

describe("MemoryRepository", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("returns empty array when nothing is stored", () => {
    const repo = new MemoryRepository();
    expect(repo.list()).toEqual([]);
  });

  it("persists entries and sorts by createdAt descending", () => {
    const repo = new MemoryRepository();
    repo.save({
      id: "a",
      artifactKind: "diary-star",
      createdAt: "2026-04-09T12:00:00.000Z",
      rawTranscript: "first",
      memoryTitle: "A",
      emotionTag: "warm",
      futureMessage: "hello future me",
      reopenAt: "2026-05-09T12:00:00.000Z",
      sealedByGesture: true
    });
    repo.save({
      id: "b",
      artifactKind: "future-comet",
      createdAt: "2026-04-10T12:00:00.000Z",
      rawTranscript: "second",
      memoryTitle: "B",
      emotionTag: "calm",
      futureMessage: "keep going",
      reopenAt: "2026-05-10T12:00:00.000Z",
      sealedByGesture: false
    });
    const entries = repo.list();
    expect(entries.map((x) => x.id)).toEqual(["b", "a"]);
    expect(localStorage.getItem(STORAGE_KEYS.entries)).not.toBeNull();
  });
});
