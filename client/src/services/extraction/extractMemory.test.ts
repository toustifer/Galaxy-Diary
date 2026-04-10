import { describe, expect, it } from "vitest";
import { extractMemoryFromTranscript } from "./extractMemory";

describe("extractMemoryFromTranscript", () => {
  it("returns structured result for a real transcript", async () => {
    const result = await extractMemoryFromTranscript(
      "I was exhausted, but my teammate brought me coffee at midnight."
    );

    expect(result.memoryTitle).toContain("I was exhausted");
    expect(result.emotionTag).toBe("tired-but-warm");
    expect(result.futureMessage).toContain("未来的你");
  });

  it("falls back when transcript is empty", async () => {
    const result = await extractMemoryFromTranscript("   ");
    expect(result.memoryTitle).toBe("未命名记忆");
    expect(result.emotionTag).toBe("mixed");
    expect(result.futureMessage).toContain("平静的日子");
  });
});
