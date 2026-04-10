import { z } from "zod";

export const ExtractionSchema = z.object({
  memoryTitle: z.string().min(1),
  emotionTag: z.string().min(1),
  futureMessage: z.string().min(1)
});

export type ExtractionResult = z.infer<typeof ExtractionSchema>;
