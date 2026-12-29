import * as v from "valibot";
import {
  spotifyContextUriSchema,
  spotifyIdSchema,
  spotifyIdsQuerySchema,
} from "~/integrations/spotify/validation";
import { taskNoteSchema, taskRateSchema, taskStatusSchema } from "../contract";

export const startResumeSchema = /* @__PURE__ */ v.object({
  contextUri: spotifyContextUriSchema,
});

export const albumIdSchema = /* @__PURE__ */ v.object({ albumId: spotifyIdSchema });
export const albumIdsSchema = /* @__PURE__ */ v.object({ albumIds: spotifyIdsQuerySchema });

export const artistIdSchema = /* @__PURE__ */ v.object({ artistId: spotifyIdSchema });
export const artistIdsSchema = /* @__PURE__ */ v.object({ artistIds: spotifyIdsQuerySchema });

export const taskIdSchema = /* @__PURE__ */ v.pipe(
  /* @__PURE__ */ v.string(),
  /* @__PURE__ */ v.uuid("Expected a UUID"),
);

export const taskIdObjectSchema = /* @__PURE__ */ v.object({ taskId: taskIdSchema });

const taskNoteFieldSchema = /* @__PURE__ */ v.optional(taskNoteSchema);
const taskRateFieldSchema = /* @__PURE__ */ v.optional(taskRateSchema);

const taskFieldsSchema = {
  note: taskNoteFieldSchema,
  rate: taskRateFieldSchema,
  status: taskStatusSchema,
};

export const insertTaskSchema = /* @__PURE__ */ v.object({
  albumId: spotifyIdSchema,
  ...taskFieldsSchema,
});

export const updateTaskSchema = /* @__PURE__ */ v.object(taskFieldsSchema);

export const pageSchema = /* @__PURE__ */ v.pipe(
  /* @__PURE__ */ v.string(),
  /* @__PURE__ */ v.regex(/^\d+$/, "Expected a non-negative integer"),
  /* @__PURE__ */ v.transform(Number),
  /* @__PURE__ */ v.integer(),
  /* @__PURE__ */ v.minValue(0),
);

export const startSeedSchema = /* @__PURE__ */ v.pipe(
  /* @__PURE__ */ v.string(),
  /* @__PURE__ */ v.regex(/^-?\d+(?:\.\d+)?$/, "Expected a number"),
  /* @__PURE__ */ v.transform(Number),
);

export const selectTasksSchema = /* @__PURE__ */ v.object({
  page: /* @__PURE__ */ v.optional(pageSchema),
  startSeed: startSeedSchema,
  status: taskStatusSchema,
});
