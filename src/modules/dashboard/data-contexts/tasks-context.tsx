import {
  createContext,
  createProjection,
  createSignal,
  onCleanup,
  useContext,
  type Accessor,
  type Component,
  type ParentProps,
} from "solid-js";
import type { TaskStatus } from "../primitives/validation";
import { useHonoClientContext } from "~/integrations/hono-client/hono-client-context";
import { STATUS_IN_PROGRESS, STATUS_NEW, STATUS_REVIEWED } from "../primitives/constansts";
import { parseResponse } from "hono/client";
import type { TaskDto, TasksPageDto } from "../task-dto";
import { createStartSeeds, writeStartSeeds } from "./start-seed";

type CreateSelectTasksResourceArgs = {
  status: TaskStatus;
  page: number;
  startSeed: number;
  revision: string;
};

export const createSelectTasksResource = (args: Accessor<CreateSelectTasksResourceArgs>) => {
  const honoClient = useHonoClientContext();

  return createProjection<TasksPageDto>(
    async () => {
      // Reading `args()` tracks all four fields, including the revision that
      // reloads bump. Only the three request fields go on the wire.
      const { page, startSeed, status } = args();
      const controller = new AbortController();
      onCleanup(() => controller.abort());

      return parseResponse(
        honoClient.api.tasks.$get(
          {
            query: { page: String(page), startSeed: String(startSeed), status },
          },
          { init: { signal: controller.signal } },
        ),
      );
    },
    { hasNext: false, items: [] },
    // The page object is reconciled by task id, so a shuffle or reload that
    // returns the same rows keeps their store identity and DOM.
    { name: "createSelectTasksResource.resource", key: "id" },
  );
};

export type TaskPageStateEntry = {
  page: number;
  startSeed: number;
  revision: string;
};

const createSelectPageState = (status: TaskStatus) => {
  const [startSeeds, setStartSeeds] = createSignal(createStartSeeds(status), {
    name: "tasks.startSeeds",
  });
  const [loadedPages, setLoadedPages] = createSignal(1, { name: "tasks.loadedPages" });
  const [revision, setRevision] = createSignal(crypto.randomUUID(), { name: "tasks.revision" });

  /**
   * Page entries are a projection, not a fresh array: a page that stays loaded
   * keeps its store identity and its `<Loading>` branch. Only leaves that
   * actually change (a new page, a new seed, a reload revision) re-run.
   */
  const pageEntries = createProjection<TaskPageStateEntry[]>(
    (draft) => {
      const pages = loadedPages();
      const seeds = startSeeds();
      const nextRevision = revision();

      for (let page = 0; page < pages; page++) {
        const entry = draft[page];

        if (entry) {
          entry.startSeed = seeds[page];
          entry.revision = nextRevision;
        } else {
          draft[page] = { page, startSeed: seeds[page], revision: nextRevision };
        }
      }

      // Shrinking (shuffle) must drop the pages that are no longer loaded.
      draft.length = pages;
    },
    [],
    { name: "tasks.pageEntries", key: "page" },
  );

  const loadMore = () => {
    const seeds = startSeeds();
    const nextSeeds = [...seeds, Math.random()];

    setStartSeeds(nextSeeds);
    writeStartSeeds(status, nextSeeds);
    setLoadedPages((current) => current + 1);
  };

  const updateSeed = () => {
    const nextSeeds = [Math.random()];

    setStartSeeds(nextSeeds);
    writeStartSeeds(status, nextSeeds);
    setLoadedPages(1);
  };

  const reload = () => {
    setRevision(crypto.randomUUID());
  };

  return {
    pageEntries,
    pageCount: loadedPages,
    loadMore,
    updateSeed,
    reload,
  };
};

export type TaskResourceItem = TaskDto;

export type TasksColumnResource = ReturnType<typeof createSelectPageState>;

const createTasksContext = () => {
  const columns = {
    [STATUS_NEW]: createSelectPageState(STATUS_NEW),
    [STATUS_IN_PROGRESS]: createSelectPageState(STATUS_IN_PROGRESS),
    [STATUS_REVIEWED]: createSelectPageState(STATUS_REVIEWED),
  };

  return { columns };
};

type TasksContextValue = ReturnType<typeof createTasksContext>;

const TasksContext = createContext<TasksContextValue | null>(null);

export const useTasksContext = () => {
  const context = useContext(TasksContext);

  if (!context) {
    throw new Error("TasksContext not defined");
  }

  return context;
};

export const TasksContextProvider: Component<ParentProps> = (props) => {
  const value = createTasksContext();

  return <TasksContext value={value}>{props.children}</TasksContext>;
};
