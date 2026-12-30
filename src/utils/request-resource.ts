import {
  createMemo,
  createProjection,
  onCleanup,
  type MemoOptions,
  type NoFn,
  type ProjectionOptions,
} from "solid-js";

const withAbortSignal = <T>(request: (signal: AbortSignal) => Promise<T>): Promise<T> => {
  const controller = new AbortController();
  onCleanup(() => controller.abort());
  return request(controller.signal);
};

/** Async memo that aborts its in-flight request when it re-runs or is disposed. */
export const createRequestResource = <T>(
  request: (signal: AbortSignal) => Promise<T>,
  options: Pick<MemoOptions<T>, "name">,
) => {
  return createMemo(() => withAbortSignal(request), { name: options.name });
};

type RequestProjectionOptions<T> = Pick<ProjectionOptions, "key" | "name"> & {
  seed: NoFn<T>;
};

/** Keyed async projection with the same request-abort lifecycle as {@link createRequestResource}. */
export const createRequestProjection = <T extends object>(
  request: (signal: AbortSignal) => Promise<T>,
  options: RequestProjectionOptions<T>,
) => {
  return createProjection(() => withAbortSignal(request), options.seed, {
    key: options.key,
    name: options.name,
  });
};
