import type { Artist, SimplifiedAlbum } from "@spotify/web-api-ts-sdk";
import * as v from "valibot";

export const STATUS_NEW = "new";
export const STATUS_IN_PROGRESS = "in-progress";
export const STATUS_REVIEWED = "reviewed";

export const BOOKMARK_STATUSES = [STATUS_NEW, STATUS_IN_PROGRESS, STATUS_REVIEWED] as const;

export const TASKS_PAGE_SIZE = 10;

// Valibot schema factories are pure; annotating them lets client bundles drop
// contract schemas that are only used by another client entry.
export const taskStatusSchema = /* @__PURE__ */ v.union([
  /* @__PURE__ */ v.literal(STATUS_NEW),
  /* @__PURE__ */ v.literal(STATUS_IN_PROGRESS),
  /* @__PURE__ */ v.literal(STATUS_REVIEWED),
]);

export type TaskStatus = v.InferOutput<typeof taskStatusSchema>;

export const taskNoteSchema = /* @__PURE__ */ v.pipe(
  /* @__PURE__ */ v.string(),
  /* @__PURE__ */ v.maxLength(2_000),
);

export const taskRateSchema = /* @__PURE__ */ v.pipe(
  /* @__PURE__ */ v.number(),
  /* @__PURE__ */ v.minValue(0),
  /* @__PURE__ */ v.maxValue(10),
);

/** Client form schema: form inputs arrive as strings and an empty rate decodes to `null`. */
export const taskFormSchema = /* @__PURE__ */ v.object({
  note: taskNoteSchema,
  rate: /* @__PURE__ */ v.pipe(
    /* @__PURE__ */ v.nullable(taskRateSchema),
    /* @__PURE__ */ v.transform((value) => value ?? undefined),
  ),
  status: taskStatusSchema,
});

/**
 * The wire shape of a task. JSON cannot carry `Date`, so timestamps are ISO
 * strings. `userId` and the ordering `randomValue` are intentionally not exposed.
 */
export type TaskDto = {
  createdAt: string | null;
  doneAt: string | null;
  id: string;
  note: string | null;
  preview: string | null;
  rate: number | null;
  releaseDate: string | null;
  spotifyArtists: string;
  spotifyId: string;
  spotifyUri: string;
  status: TaskStatus;
  title: string;
  updatedAt: string | null;
  url: string | null;
};

/**
 * One page of a board column. The client needs `hasNext` up front so the
 * column can disable its "next page" control without probing for an empty
 * page first.
 */
export type TasksPageDto = {
  hasNext: boolean;
  items: TaskDto[];
};

/** One artist's albums in the details dialog aggregate response. */
export type ArtistAlbumsDto = {
  albums: SimplifiedAlbum[];
  artistId: string;
};

/** A related artist and its albums in the details dialog aggregate response. */
export type RelatedArtistAlbumsDto = {
  albums: SimplifiedAlbum[];
  artist: Artist;
};

export type ArtistDetailsDto = {
  artists: ArtistAlbumsDto[];
  related: RelatedArtistAlbumsDto[];
};
