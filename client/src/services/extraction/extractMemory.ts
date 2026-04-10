import type { ExtractionResult } from "./types";
import { ExtractionSchema } from "./types";

const fallbackResult: ExtractionResult = {
  memoryTitle: "未命名记忆",
  emotionTag: "mixed",
  futureMessage: "未来的你，这个平静的日子也值得被记住。"
};

const emotionMatchers: [RegExp, string][] = [
  [/tired|exhausted|late|weariness/i, "tired-but-warm"],
  [/happy|grateful|joy/i, "warm"],
  [/calm|peaceful|steady/i, "calm"]
];

export async function extractMemoryFromTranscript(
  transcript: string
): Promise<ExtractionResult> {
  const clean = transcript.trim();
  if (!clean) {
    return fallbackResult;
  }

  const emotion =
    emotionMatchers.find(([pattern]) => pattern.test(clean))?.[1] ??
    "reflective";

  const guess: ExtractionResult = {
    memoryTitle: clean.length > 32 ? clean.slice(0, 32).trim() : clean,
    emotionTag: emotion,
    futureMessage: `未来的你，记住这一刻：${clean.slice(0, 64)}`
  };

  return ExtractionSchema.parse(guess);
}
