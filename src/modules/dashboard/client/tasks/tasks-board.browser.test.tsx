import { Loading } from "solid-js";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { expectScreenshot, renderWithProviders } from "~/testing";
import { HttpResponse, http, seedMockDb, worker } from "~/testing/msw";
import { getMockDb } from "~/testing/msw/db";
import { STATUS_IN_PROGRESS, STATUS_NEW, STATUS_REVIEWED, TASKS_PAGE_SIZE } from "../../contract";
import { CurrentlyPlayingContextProvider } from "../data-contexts/currently-playing-context";
import { TasksContextProvider, useTasksContext } from "../data-contexts/tasks-context";
import { TasksBoard } from "./tasks-board";
import { createTask } from "../../tests/fixtures";
import type { TaskStatus } from "../../contract";

/** Per-test override of the default `/api/tasks` handler. */
const getTasksOverride = () =>
  http.get("/api/tasks", ({ request }) => {
    const status = new URL(request.url).searchParams.get("status");

    return HttpResponse.json({
      hasNext: false,
      items:
        status === STATUS_NEW
          ? [createTask({ id: "task-override", title: "Custom Task", status: STATUS_NEW })]
          : [],
    });
  });

/** localStorage key holding one column's page seeds. */
const startSeedsKey = (status: TaskStatus) => `startSeed:${status}`;

const START_SEED_STATUSES = [STATUS_NEW, STATUS_IN_PROGRESS, STATUS_REVIEWED] as const;

const clearStartSeeds = () => {
  for (const status of START_SEED_STATUSES) {
    localStorage.removeItem(startSeedsKey(status));
  }
};

/** Drives the new-column seed so a test can observe the update without UI. */
const SeedUpdater = () => {
  const tasks = useTasksContext();

  return (
    <button onClick={() => tasks.columns[STATUS_NEW].updateSeed()} type="button">
      Update seed
    </button>
  );
};

/** Seeds `count` tasks in one column, titled `<label> 01` … `<label> NN`. */
const createTasksForColumn = (status: TaskStatus, label: string, count: number) =>
  Array.from({ length: count }, (_, index) => {
    const suffix = String(index + 1).padStart(2, "0");

    return createTask({ id: `${status}-${suffix}`, status, title: `${label} ${suffix}` });
  });

/**
 * The column wrapper. Walking up from the heading reaches the cards and the
 * pagination controls, so assertions and clicks stay scoped to one column.
 * The heading sits inside the header row, whose parent is the column wrapper.
 */
const columnUnder = (heading: string) =>
  page.getByRole("heading", { name: heading }).element().closest("div")!.parentElement!;

const findColumnButton = (heading: string, name: string) =>
  [...columnUnder(heading).querySelectorAll("button")].find(
    (candidate) => candidate.textContent?.trim() === name,
  );

const columnButton = (heading: string, name: string): HTMLButtonElement => {
  const button = findColumnButton(heading, name);

  if (!button) {
    throw new Error(`No "${name}" button in the "${heading}" column`);
  }

  return button;
};

describe("TasksBoard", () => {
  it("renders the tasks returned by the Hono API, grouped by status", async () => {
    seedMockDb({
      tasks: [
        createTask({ id: "task-new", title: "Nude", status: STATUS_NEW }),
        createTask({
          id: "task-progress",
          status: STATUS_IN_PROGRESS,
          title: "House of Cards",
        }),
        createTask({
          id: "task-reviewed",
          status: STATUS_REVIEWED,
          title: "Weird Fishes / Arpeggi",
        }),
      ],
    });

    renderTasksBoard();

    await expect.element(page.getByText("Nude").first()).toBeVisible();
    await expect.element(page.getByText("House of Cards").first()).toBeVisible();
    await expect.element(page.getByText("Weird Fishes / Arpeggi").first()).toBeVisible();

    const cover = page.getByRole("img", { name: "Nude" }).element();
    expect(cover).toHaveAttribute("loading", "lazy");
    expect(cover).toHaveAttribute("decoding", "async");
  });

  it("lets a test override an API handler for a single case", async () => {
    worker.use(getTasksOverride());

    renderTasksBoard();

    await expect.element(page.getByText("Custom Task").first()).toBeVisible();
    expect(page.getByText("In Rainbows").elements()).toHaveLength(0);
  });

  it("starts each column's task queries from its own stored seed list", async () => {
    localStorage.setItem(startSeedsKey(STATUS_NEW), JSON.stringify([0.42]));
    localStorage.setItem(startSeedsKey(STATUS_IN_PROGRESS), JSON.stringify([0.43]));
    localStorage.setItem(startSeedsKey(STATUS_REVIEWED), JSON.stringify([0.44]));
    const seeds = new Map<string, string | null>();

    worker.use(
      http.get("/api/tasks", ({ request }) => {
        const url = new URL(request.url);
        seeds.set(url.searchParams.get("status") ?? "", url.searchParams.get("startSeed"));

        return HttpResponse.json({ hasNext: false, items: [] });
      }),
    );

    try {
      renderTasksBoard();

      await expect.poll(() => seeds.size, { timeout: 5_000 }).toBe(3);
      expect(seeds).toEqual(
        new Map([
          [STATUS_NEW, "0.42"],
          [STATUS_IN_PROGRESS, "0.43"],
          [STATUS_REVIEWED, "0.44"],
        ]),
      );
    } finally {
      clearStartSeeds();
    }
  });

  it("generates and stores a seed list when localStorage has none", async () => {
    clearStartSeeds();
    const seeds = new Map<string, string | null>();

    worker.use(
      http.get("/api/tasks", ({ request }) => {
        const url = new URL(request.url);
        seeds.set(url.searchParams.get("status") ?? "", url.searchParams.get("startSeed"));

        return HttpResponse.json({ hasNext: false, items: [] });
      }),
    );

    try {
      renderTasksBoard();

      await expect.poll(() => seeds.size, { timeout: 5_000 }).toBe(3);

      for (const status of START_SEED_STATUSES) {
        const stored = localStorage.getItem(startSeedsKey(status));
        expect(stored).not.toBeNull();

        const [seed] = JSON.parse(stored ?? "[]") as number[];
        expect(seeds.get(status)).toBe(String(seed));
      }
    } finally {
      clearStartSeeds();
    }
  });

  it("updateSeed stores the new seed list and queries with it", async () => {
    localStorage.setItem(startSeedsKey(STATUS_NEW), JSON.stringify([0.1]));
    const seeds: (string | null)[] = [];

    worker.use(
      http.get("/api/tasks", ({ request }) => {
        seeds.push(new URL(request.url).searchParams.get("startSeed"));

        return HttpResponse.json({ hasNext: false, items: [] });
      }),
    );

    try {
      renderWithProviders(() => (
        <Loading>
          <TasksContextProvider>
            <TasksBoard />
            <SeedUpdater />
          </TasksContextProvider>
        </Loading>
      ));

      await expect.element(page.getByRole("button", { name: "Update seed" })).toBeVisible();

      await page.getByRole("button", { name: "Update seed" }).click();

      await expect
        .poll(
          () => {
            const stored = localStorage.getItem(startSeedsKey(STATUS_NEW));
            const [seed] = stored ? (JSON.parse(stored) as number[]) : [];

            return seeds.includes(String(seed));
          },
          { timeout: 5_000 },
        )
        .toBe(true);

      const storedSeeds = JSON.parse(
        localStorage.getItem(startSeedsKey(STATUS_NEW)) ?? "[]",
      ) as number[];
      expect(storedSeeds).toHaveLength(1);
      expect(storedSeeds[0]).not.toBe(0.1);
    } finally {
      clearStartSeeds();
    }
  });

  it("regenerates a column's seed from its header button", async () => {
    localStorage.setItem(startSeedsKey(STATUS_NEW), JSON.stringify([0.1]));

    try {
      renderTasksBoard();

      await expect.element(page.getByRole("heading", { name: "New" })).toBeVisible();

      columnButton("New", "Shuffle").click();

      await expect
        .poll(
          () => {
            const stored = localStorage.getItem(startSeedsKey(STATUS_NEW));
            const [seed] = stored ? (JSON.parse(stored) as number[]) : [];

            return seed;
          },
          { timeout: 5_000 },
        )
        .not.toBe(0.1);
    } finally {
      clearStartSeeds();
    }
  });

  it("uses a separate start seed for each page", async () => {
    localStorage.setItem(startSeedsKey(STATUS_NEW), JSON.stringify([0.1, 0.2]));
    seedMockDb({ tasks: createTasksForColumn(STATUS_NEW, "New", 12) });
    const requests: { page: number; startSeed: string | null }[] = [];

    worker.use(
      http.get("/api/tasks", ({ request }) => {
        const url = new URL(request.url);
        const status = url.searchParams.get("status");
        const pageNumber = Number(url.searchParams.get("page") ?? 0);

        if (status === STATUS_NEW) {
          requests.push({ page: pageNumber, startSeed: url.searchParams.get("startSeed") });
        }

        const tasks = getMockDb().tasks.filter((task) => task.status === status);
        const start = pageNumber * TASKS_PAGE_SIZE;

        return HttpResponse.json({
          hasNext: start + TASKS_PAGE_SIZE < tasks.length,
          items: tasks.slice(start, start + TASKS_PAGE_SIZE),
        });
      }),
    );

    try {
      renderTasksBoard();

      await expect.element(page.getByText("New 01").first()).toBeVisible();
      await expect
        .poll(() => requests.find((request) => request.page === 0)?.startSeed, { timeout: 5_000 })
        .toBe("0.1");

      columnButton("New", "Load more").click();

      await expect.element(page.getByText("New 11").first()).toBeVisible();
      await expect
        .poll(() => requests.find((request) => request.page === 1)?.startSeed, { timeout: 5_000 })
        .toBe("0.2");
    } finally {
      clearStartSeeds();
    }
  });

  it("loads more tasks into a column without replacing the loaded ones", async () => {
    seedMockDb({ tasks: createTasksForColumn(STATUS_NEW, "New", 12) });

    renderTasksBoard();

    await expect.element(page.getByText("New 01").first()).toBeVisible();
    expect(page.getByText("New 11").elements()).toHaveLength(0);

    columnButton("New", "Load more").click();

    // The second page is appended and the previously loaded page stays put.
    await expect.element(page.getByText("New 11").first()).toBeVisible();
    await expect.element(page.getByText("New 12").first()).toBeVisible();
    await expect.element(page.getByText("New 01").first()).toBeVisible();

    // All pages are loaded; nothing left to load.
    expect(findColumnButton("New", "Load more")).toBeUndefined();
  });

  it("loads more pages per column independently", async () => {
    seedMockDb({
      tasks: [
        ...createTasksForColumn(STATUS_NEW, "New", 12),
        ...createTasksForColumn(STATUS_IN_PROGRESS, "Progress", 12),
      ],
    });

    renderTasksBoard();

    await expect.element(page.getByText("New 01").first()).toBeVisible();
    await expect.element(page.getByText("Progress 01").first()).toBeVisible();

    // Growing "New" leaves "In progress" on its own first page.
    columnButton("New", "Load more").click();

    await expect.element(page.getByText("New 11").first()).toBeVisible();
    await expect.element(page.getByText("Progress 01").first()).toBeVisible();
    expect(page.getByText("Progress 11").elements()).toHaveLength(0);

    // Growing "In progress" leaves "New" fully loaded.
    columnButton("In progress", "Load more").click();

    await expect.element(page.getByText("Progress 11").first()).toBeVisible();
    await expect.element(page.getByText("New 11").first()).toBeVisible();
  });

  it("hides Load more for a column that fits on one page", async () => {
    seedMockDb({ tasks: createTasksForColumn(STATUS_NEW, "New", 3) });

    renderTasksBoard();

    await expect.element(page.getByText("New 03").first()).toBeVisible();
    expect(findColumnButton("New", "Load more")).toBeUndefined();
  });

  it("keeps a failed column isolated and retries it from the column error card", async () => {
    let failNew = true;

    worker.use(
      http.get("/api/tasks", ({ request }) => {
        const url = new URL(request.url);
        const status = url.searchParams.get("status");

        if (status === STATUS_NEW && failNew) {
          return HttpResponse.json({ message: "Column unavailable" }, { status: 500 });
        }

        const tasks = getMockDb().tasks.filter((task) => task.status === status);

        return HttpResponse.json({ hasNext: false, items: tasks });
      }),
    );

    renderTasksBoard();

    await expect.element(page.getByRole("heading", { name: "New" })).toBeVisible();
    await expect.element(page.getByText("Kid A").first()).toBeVisible();
    await expect
      .element(page.getByText("Something went wrong", { exact: false }).first())
      .toBeVisible();
    expect(page.getByText("In Rainbows").elements()).toHaveLength(0);

    failNew = false;
    columnButton("New", "Reload").click();

    await expect.element(page.getByText("In Rainbows").first()).toBeVisible();
  });

  it("keeps the board usable when the player request fails", async () => {
    worker.use(
      http.get("/api/player/currently-playing", () =>
        HttpResponse.json({ message: "Player unavailable" }, { status: 500 }),
      ),
    );

    renderTasksBoard();

    await expect.element(page.getByText("In Rainbows").first()).toBeVisible();
    await expect.element(page.getByText("Kid A").first()).toBeVisible();
  });

  it("keeps the loaded tasks visible and disables Load more while a page is in flight", async () => {
    seedMockDb({ tasks: createTasksForColumn(STATUS_NEW, "New", 12) });

    // Same handler as the default one, but the second page answers slowly so
    // the pending state is observable.
    worker.use(
      http.get("/api/tasks", async ({ request }) => {
        const url = new URL(request.url);
        const status = url.searchParams.get("status");
        const pageNumber = Number(url.searchParams.get("page") ?? 0);

        if (pageNumber > 0) {
          await new Promise((resolve) => setTimeout(resolve, 200));
        }

        const tasks = getMockDb().tasks.filter((task) => task.status === status);
        const start = pageNumber * TASKS_PAGE_SIZE;

        return HttpResponse.json({
          hasNext: start + TASKS_PAGE_SIZE < tasks.length,
          items: tasks.slice(start, start + TASKS_PAGE_SIZE),
        });
      }),
    );

    renderTasksBoard();

    await expect.element(page.getByText("New 01").first()).toBeVisible();

    columnButton("New", "Load more").click();

    await expect.element(page.getByRole("button", { name: "Load more" })).toBeDisabled();
    await expect.element(page.getByText("New 01").first()).toBeVisible();

    await expect.element(page.getByText("New 11").first()).toBeVisible();
    expect(page.getByRole("button", { name: "Load more" }).elements()).toHaveLength(0);
  });

  it("looks right with tasks in every column", async () => {
    // The three-column board is wider than the default test viewport; widen it
    // so the screenshot paints every column instead of the clipped scroll view.
    await page.viewport(2000, 900);

    seedMockDb({
      tasks: [
        createTask({ id: "task-new", title: "Nude", status: STATUS_NEW }),
        createTask({ id: "task-progress", status: STATUS_IN_PROGRESS, title: "House of Cards" }),
        createTask({
          id: "task-reviewed",
          status: STATUS_REVIEWED,
          title: "Weird Fishes / Arpeggi",
        }),
      ],
    });

    renderTasksBoard();

    await expect.element(page.getByText("Nude").first()).toBeVisible();
    await expect.element(page.getByText("House of Cards").first()).toBeVisible();
    await expect.element(page.getByText("Weird Fishes / Arpeggi").first()).toBeVisible();

    await expectScreenshot("columns");
  });
});

/**
 * Integration coverage for a composed UI feature: the board renders whatever
 * the Hono API returns through MSW, including mutations the components make.
 */
const renderTasksBoard = () =>
  renderWithProviders(() => (
    <Loading>
      <TasksContextProvider>
        <CurrentlyPlayingContextProvider>
          <TasksBoard />
        </CurrentlyPlayingContextProvider>
      </TasksContextProvider>
    </Loading>
  ));
