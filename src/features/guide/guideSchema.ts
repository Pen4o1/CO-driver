import { z } from 'zod';

export const guideTableSchema = z.object({
  title: z.string(),
  headers: z.array(z.string()),
  rows: z.array(z.array(z.string())),
});

export type GuideTable = z.infer<typeof guideTableSchema>;

export const guideMatchSchema = z.object({
  text: z.string(),
  source: z.string(),
  score: z.number(),
  chunk_index: z.number(),
  kind: z.enum(['table', 'text']).optional(),
  tables: z.array(guideTableSchema).default([]),
});

export const guideAnswerSchema = z.object({
  answer: z.string(),
  sources: z.array(z.string()),
  tables: z.array(guideTableSchema).default([]),
  matches: z.array(guideMatchSchema),
});

export type GuideAnswer = z.infer<typeof guideAnswerSchema>;
