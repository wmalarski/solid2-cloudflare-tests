import {
  createContext,
  createProjection,
  createSignal,
  useContext,
  type Accessor,
  type Component,
  type ParentProps,
} from "solid-js";
import { STATUS_IN_PROGRESS, STATUS_NEW, STATUS_REVIEWED, type TaskStatus } from "../../contract";
import { useHonoClientContext } from "~/integrations/hono-client/hono-client-context";
import { createRequestProjection } from "~/utils/request-resource";
import type { TaskDto } from "../../contract";
import { fetchTasksPage } from "../api";
import { createStartSeeds, writeStartSeeds } from "./start-seed";

type CreateSelectTasksResourceArgs = {
  status: TaskStatus;
  page: number;
  startSeed: number;
  revision: number;
};

export const createSelectTasksResource = (args: Accessor<CreateSelectTasksResourceArgs>) => {
  const honoClient = useHonoClientContext();

  return createRequestProjection(
    (signal) => {
      // Reading `args()` tracks all four fields, including the revision that
      // invalidations bump. Only the three request fields go on the wire.
      const { page, startSeed, status } = args();

      return fetchTasksPage(honoClient, { page, startSeed, status }, signal);
    },
    {
      key: "id",
      name: "createSelectTasksResource.resource",
      // The page object is reconciled by task id, so a shuffle or invalidation
      // that returns the same rows keeps their store identity and DOM.
      seed: { hasNext: false, items: [] },
    },
  );
};

export type TaskPageStateEntry = {
  page: number;
  startSeed: number;
  revision: number;
};

const createSelectPageState = (status: TaskStatus) => {
  const [startSeeds, setStartSeeds] = createSignal(createStartSeeds(status), {
    name: "tasks.startSeeds",
  });
  const [loadedPages, setLoadedPages] = createSignal(1, { name: "tasks.loadedPages" });
  const [pageRevisions, setPageRevisions] = createSignal<number[]>([], {
    name: "tasks.pageRevisions",
  });

  /**
   * Page entries are a projection, not a fresh array: a page that stays loaded
   * keeps its store identity and its `<Loading>` branch. Only leaves that
   * actually change (a new page, a new seed, or an invalidated page revision)
   * re-run.
   */
  const pageEntries = createProjection<TaskPageStateEntry[]>(
    (draft) => {
      const pages = loadedPages();
      const seeds = startSeeds();
      const revisions = pageRevisions();

      for (let page = 0; page < pages; page++) {
        const entry = draft[page];
        const startSeed = seeds[page];
        const revision = revisions[page] ?? 0;

        if (entry) {
          entry.startSeed = startSeed;
          entry.revision = revision;
        } else {
          draft[page] = { page, startSeed, revision };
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
    setPageRevisions([]);
  };

  /** Refetches only the given page; use when item membership and order are unchanged. */
  const invalidatePage = (page: number) => {
    setPageRevisions((current) => {
      const next = [...current];
      next[page] = (next[page] ?? 0) + 1;
      return next;
    });
  };

  /**
   * Refetches the given page and every loaded page after it. Insertions,
   * deletions and status moves shift offsets, so later pages must reload to
   * avoid hiding/duplicating items at page boundaries.
   */
  const invalidateFromPage = (page: number) => {
    const pages = loadedPages();

    setPageRevisions((current) => {
      const next = [...current];

      for (let index = page; index < pages; index++) {
        next[index] = (next[index] ?? 0) + 1;
      }

      return next;
    });
  };

  return {
    pageEntries,
    pageCount: loadedPages,
    loadMore,
    updateSeed,
    invalidatePage,
    invalidateFromPage,
  };
};

export type TaskResourceItem = TaskDto;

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
