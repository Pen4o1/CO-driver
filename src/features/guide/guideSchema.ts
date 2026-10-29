import { z } from 'zod';

export const guideMatchSchema = z.object({
  text: z.string(),
  source: z.string(),
  score: z.number(),
  chunk_index: z.number(),
});

export const guideAnswerSchema = z.object({
  answer: z.string(),
  sources: z.array(z.string()),
  matches: z.array(guideMatchSchema),
});

export type GuideAnswer = z.infer<typeof guideAnswerSchema>;
