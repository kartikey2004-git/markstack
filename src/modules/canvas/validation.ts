import { z } from "zod";

export const CANVAS_TITLE_MAX = 120;
export const CANVAS_MAX_BYTES = 4_500_000;

export const canvasDataSchema = z.looseObject({
  elements: z.array(z.unknown()),
  appState: z.record(z.string(), z.unknown()).optional(),
  files: z.record(z.string(), z.unknown()).optional(),
});

const canvasTitle = z.string().transform((value) => value.trim().slice(0, CANVAS_TITLE_MAX));

export const createCanvasSchema = z.object({
  title: canvasTitle.optional(),
  data: canvasDataSchema.optional(),
});

export const saveCanvasSchema = z.object({
  canvasId: z.string().min(1).max(100),
  data: canvasDataSchema,
  title: canvasTitle.optional(),
});
