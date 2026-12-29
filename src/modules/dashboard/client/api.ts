import { parseResponse } from "hono/client";
import type { HonoClient } from "~/integrations/hono-client/create-client";
import type { ArtistDetailsDto, TaskDto, TaskStatus, TasksPageDto } from "../contract";

export type TasksPageQuery = {
  page: number;
  startSeed: number;
  status: TaskStatus;
};

export type CreateTaskInput = {
  albumId: string;
  note?: string;
  rate?: number;
  status: TaskStatus;
};

export type UpdateTaskInput = {
  note?: string;
  rate?: number;
  status: TaskStatus;
};

export const fetchCurrentlyPlaying = (client: HonoClient, signal: AbortSignal) => {
  return parseResponse(
    client.api.player["currently-playing"].$get(undefined, { init: { signal } }),
  );
};

export const fetchTasksPage = (
  client: HonoClient,
  query: TasksPageQuery,
  signal: AbortSignal,
): Promise<TasksPageDto> => {
  return parseResponse(
    client.api.tasks.$get(
      {
        query: {
          page: String(query.page),
          startSeed: String(query.startSeed),
          status: query.status,
        },
      },
      { init: { signal } },
    ),
  );
};

export const createTask = (client: HonoClient, input: CreateTaskInput): Promise<TaskDto> => {
  return parseResponse(client.api.tasks.$post({ json: input }));
};

export const updateTask = (
  client: HonoClient,
  taskId: string,
  input: UpdateTaskInput,
): Promise<TaskDto> => {
  return parseResponse(
    client.api.tasks[":taskId"].$put({
      param: { taskId },
      json: input,
    }),
  );
};

export const deleteTask = async (client: HonoClient, taskId: string): Promise<void> => {
  await parseResponse(
    client.api.tasks[":taskId"].$delete({
      param: { taskId },
    }),
  );
};

export const startResumePlayback = async (
  client: HonoClient,
  contextUri: string,
): Promise<void> => {
  await parseResponse(
    client.api.player["start-resume"].$put({
      json: { contextUri },
    }),
  );
};

const ARTIST_DETAILS_CACHE_TTL_MS = 60_000;

type ArtistDetailsCacheEntry = {
  expiresAt: number;
  value: ArtistDetailsDto;
};

const artistDetailsCache = new Map<string, ArtistDetailsCacheEntry>();

/** Clears the short-lived details cache (used by tests between cases). */
export const clearArtistDetailsCache = () => {
  artistDetailsCache.clear();
};

export const fetchArtistDetails = async (
  client: HonoClient,
  artistIds: string[],
  signal: AbortSignal,
): Promise<ArtistDetailsDto> => {
  const cacheKey = [...new Set(artistIds)].join(",");
  const now = Date.now();
  const cached = artistDetailsCache.get(cacheKey);

  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  if (cached) {
    artistDetailsCache.delete(cacheKey);
  }

  const value = await parseResponse(
    client.api.artists.details.$get({ query: { artistIds: cacheKey } }, { init: { signal } }),
  );

  artistDetailsCache.set(cacheKey, {
    expiresAt: Date.now() + ARTIST_DETAILS_CACHE_TTL_MS,
    value,
  });

  return value;
};
