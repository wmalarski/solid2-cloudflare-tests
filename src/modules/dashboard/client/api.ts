import { parseResponse } from "hono/client";
import type { HonoClient } from "~/integrations/hono-client/create-client";
import type { TaskDto, TaskStatus, TasksPageDto } from "../contract";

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

export const fetchArtistAlbums = (client: HonoClient, artistId: string, signal: AbortSignal) => {
  return parseResponse(
    client.api.artists[":artistId"].albums.$get({ param: { artistId } }, { init: { signal } }),
  );
};

export const fetchRelatedArtistAlbums = (
  client: HonoClient,
  artistIds: string[],
  signal: AbortSignal,
) => {
  return parseResponse(
    client.api.artists.related.$get(
      { query: { artistIds: artistIds.join(",") } },
      { init: { signal } },
    ),
  );
};
