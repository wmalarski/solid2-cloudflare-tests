import * as v from "valibot";
import {
  spotifyContextUriSchema,
  spotifyIdSchema,
  spotifyIdsQuerySchema,
} from "~/integrations/spotify/validation";
import { STATUS_IN_PROGRESS, STATUS_NEW, STATUS_REVIEWED } from "./client/primitives/constansts";

// Valibot schema factories are pure; annotating them lets client bundles drop
// contract schemas that only Worker routes use.
export const taskStatusSchema = /* @__PURE__ */ v.union([
  /* @__PURE__ */ v.literal(STATUS_NEW),
  /* @__PURE__ */ v.literal(STATUS_IN_PROGRESS),
  /* @__PURE__ */ v.literal(STATUS_REVIEWED),
]);

export type TaskStatus = v.InferOutput<typeof taskStatusSchema>;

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

const taskNoteSchema = /* @__PURE__ */ v.pipe(
  /* @__PURE__ */ v.string(),
  /* @__PURE__ */ v.maxLength(2_000),
);
const taskRateSchema = /* @__PURE__ */ v.pipe(
  /* @__PURE__ */ v.number(),
  /* @__PURE__ */ v.minValue(0),
  /* @__PURE__ */ v.maxValue(10),
);

const taskNoteFieldSchema = /* @__PURE__ */ v.optional(taskNoteSchema);
const taskRateFieldSchema = /* @__PURE__ */ v.optional(taskRateSchema);

export const taskFieldsSchema = {
  note: taskNoteFieldSchema,
  rate: taskRateFieldSchema,
  status: taskStatusSchema,
};

/** Client form schema: form inputs arrive as strings and an empty rate decodes to `null`. */
export const taskFormSchema = /* @__PURE__ */ v.object({
  note: taskNoteSchema,
  rate: /* @__PURE__ */ v.pipe(
    /* @__PURE__ */ v.nullable(taskRateSchema),
    /* @__PURE__ */ v.transform((value) => value ?? undefined),
  ),
  status: taskStatusSchema,
});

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
