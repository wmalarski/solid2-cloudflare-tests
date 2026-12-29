import * as v from "valibot";
import type { task } from "~/integrations/drizzle/schema";
import { taskStatusSchema, type TaskDto } from "../contract";

type TaskRow = typeof task.$inferSelect;

/**
 * Serializes a Drizzle task row into the wire DTO. JSON cannot carry `Date`,
 * so timestamps are converted here instead of relying on `c.json()`.
 */
export const toTaskDto = (row: TaskRow): TaskDto => ({
  createdAt: row.createdAt?.toISOString() ?? null,
  doneAt: row.doneAt?.toISOString() ?? null,
  id: row.id,
  note: row.note,
  preview: row.preview,
  rate: row.rate,
  releaseDate: row.releaseDate?.toISOString() ?? null,
  spotifyArtists: row.spotifyArtists,
  spotifyId: row.spotifyId,
  spotifyUri: row.spotifyUri,
  status: v.parse(taskStatusSchema, row.status),
  title: row.title,
  updatedAt: row.updatedAt?.toISOString() ?? null,
  url: row.url,
});
