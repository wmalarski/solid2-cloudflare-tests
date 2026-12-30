import { delay, HttpResponse, http } from "msw";
import { Loading } from "solid-js";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { captureScenario, loadBudgetFile, renderWithProviders } from "~/testing";
import { seedMockDb, worker } from "~/testing/msw";
import { getMockDb } from "~/testing/msw/db";
import budgetFile from "./task-actions.budget.json";
import { STATUS_IN_PROGRESS, STATUS_NEW, STATUS_REVIEWED, TASKS_PAGE_SIZE } from "../../contract";
import { CurrentlyPlayingContextProvider } from "../data-contexts/currently-playing-context";
import { TasksContextProvider } from "../data-contexts/tasks-context";
import { CurrentlyPlayingSection } from "../currently-playing-section/currently-playing-section";
import { TasksBoard } from "./tasks-board";
import { createPlaybackState, createTask } from "../../tests/fixtures";

const budget = loadBudgetFile(budgetFile);

/** The `<dialog>` currently in the top layer; closed dialogs stay hidden. */
const openDialog = () => page.getByRole("dialog");

/** Poll options generous enough to cover the mocked round-trip and refresh. */
const poll = { timeout: 5_000 };

/**
 * The board column rendered under the heading with the given (translated)
 * label. Walks up from the heading to its column wrapper so assertions can be
 * scoped to a single status. The heading sits inside the header row, whose
 * parent is the column wrapper.
 */
const columnUnder = (heading: string) =>
  page.getByRole("heading", { name: heading }).element().closest("div")!.parentElement!;

const columnText = (heading: string) => columnUnder(heading).textContent ?? "";

/** The card whose title matches, located by its title instead of its actions. */
const cardWithTitle = (title: string) =>
  [...document.querySelectorAll<HTMLElement>("li")].find(
    (card) => card.querySelector(".card-title")?.textContent === title,
  ) ?? null;

/** Reads the value shown next to an `InfoRowItem` label inside a card. */
const infoValue = (card: HTMLElement, name: string) => {
  const label = [...card.querySelectorAll("span.font-semibold")].find(
    (span) => span.textContent === name,
  );

  return label?.nextElementSibling?.textContent ?? null;
};

/** Nests the board (and optionally the player card) in the dashboard contexts. */
const renderBoard = (withPlayer = false) =>
  renderWithProviders(() => (
    <Loading>
      <TasksContextProvider>
        <CurrentlyPlayingContextProvider>
          <TasksBoard />
          {withPlayer ? <CurrentlyPlayingSection /> : null}
        </CurrentlyPlayingContextProvider>
      </TasksContextProvider>
    </Loading>
  ));

/** The button with an exact text label inside one column. */
const columnButton = (heading: string, name: string): HTMLButtonElement | undefined =>
  [...columnUnder(heading).querySelectorAll("button")].find(
    (candidate) => candidate.textContent?.trim() === name,
  );

/** `count` tasks in the **New** column, titled `New 01` … `New NN`. */
const seedColumn = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    createTask({
      id: `new-${index + 1}`,
      status: STATUS_NEW,
      title: `New ${String(index + 1).padStart(2, "0")}`,
    }),
  );

/** Network latency the mocked API serves, so `Loading` fallbacks are real waits. */
const MOCK_LATENCY_MS = 200;

/** Long enough that the in-flight assertions cannot race the mocked round-trip. */
const IN_FLIGHT_MS = 500;

/** Serves the mocked API with latency so the board's `Loading` boundaries wait. */
const delayMockedApi = () => {
  worker.use(
    http.get("/api/tasks", async ({ request }) => {
      await delay(MOCK_LATENCY_MS);

      const url = new URL(request.url);
      const status = url.searchParams.get("status");
      const pageNumber = Number(url.searchParams.get("page") ?? 0);
      const tasks = getMockDb().tasks.filter((task) => task.status === status);
      const start = pageNumber * TASKS_PAGE_SIZE;

      return HttpResponse.json({
        hasNext: start + TASKS_PAGE_SIZE < tasks.length,
        items: tasks.slice(start, start + TASKS_PAGE_SIZE),
      });
    }),
    http.get("/api/player/currently-playing", async () => {
      await delay(MOCK_LATENCY_MS);

      return HttpResponse.json(getMockDb().currentlyPlaying);
    }),
  );
};

/**
 * Integration coverage for the task mutations exposed on the board: each test
 * drives the real dialogs and forms, lets the `action` hit the mocked Hono API,
 * and asserts on what the board shows after it refreshes.
 */
describe("task actions", () => {
  it("creates a task from the currently playing album", async () => {
    seedMockDb({ currentlyPlaying: createPlaybackState(), tasks: [] });

    renderBoard(true);

    // The player card only offers the "Save album" dialog once the album loads.
    await expect.element(page.getByRole("button", { name: "Save" })).toBeVisible();
    await page.getByRole("button", { name: "Save" }).click();

    const dialog = openDialog();
    await dialog.getByLabelText("Note").fill("Great record");
    await dialog.getByLabelText("Rate").fill("9");
    await dialog.getByLabelText("Status").selectOptions(STATUS_IN_PROGRESS);
    await dialog.getByRole("button", { name: "Save" }).click();

    // The optimistic insert lands in the "In progress" column and the follow-up
    // GET confirms it with the note that was submitted.
    await expect.poll(() => columnText("In progress"), poll).toContain("Great record");
  });

  it("invalidates every loaded page after inserting into a multi-page column", async () => {
    seedMockDb({
      currentlyPlaying: createPlaybackState(),
      tasks: seedColumn(12),
    });
    const requestedPages: number[] = [];

    worker.use(
      http.get("/api/tasks", ({ request }) => {
        const url = new URL(request.url);
        const status = url.searchParams.get("status");
        const pageNumber = Number(url.searchParams.get("page") ?? 0);
        requestedPages.push(pageNumber);

        const tasks = getMockDb().tasks.filter((task) => task.status === status);
        const start = pageNumber * TASKS_PAGE_SIZE;

        return HttpResponse.json({
          hasNext: start + TASKS_PAGE_SIZE < tasks.length,
          items: tasks.slice(start, start + TASKS_PAGE_SIZE),
        });
      }),
    );

    renderBoard(true);

    await expect.element(page.getByRole("button", { name: "Save" })).toBeVisible();
    await expect.element(page.getByText("New 01").first()).toBeVisible();
    columnButton("New", "Load more")?.click();
    await expect.element(page.getByText("New 11").first()).toBeVisible();
    requestedPages.length = 0;

    await page.getByRole("button", { name: "Save" }).click();

    const dialog = openDialog();
    await dialog.getByLabelText("Note").fill("Shift pages");
    await dialog.getByLabelText("Status").selectOptions(STATUS_NEW);
    await dialog.getByRole("button", { name: "Save" }).click();

    await expect.poll(() => columnText("New"), poll).toContain("Shift pages");
    expect(requestedPages.toSorted((a, b) => a - b)).toEqual([0, 1]);
    expect(columnText("New")).toContain("New 10");
    expect(columnText("New")).toContain("New 11");
    expect(columnText("New")).toContain("New 12");
  });

  it("updates a task's note and rate", async () => {
    seedMockDb({
      tasks: [createTask({ id: "task-1", note: null, rate: null, status: STATUS_NEW })],
    });

    renderBoard();

    await page.getByRole("button", { name: "Update" }).first().click();

    const dialog = openDialog();
    await dialog.getByLabelText("Note").fill("Best song");
    await dialog.getByLabelText("Rate").fill("7");
    await dialog.getByRole("button", { name: "Update" }).click();

    await expect.poll(() => cardWithTitle("In Rainbows")?.textContent, poll).toContain("Best song");
    await expect
      .poll(() => {
        const card = cardWithTitle("In Rainbows");
        return card ? infoValue(card, "Rate") : null;
      }, poll)
      .toBe("7");
  });

  it("shows the update button's loading state while saving", async () => {
    seedMockDb({
      tasks: [createTask({ id: "task-1", note: null, rate: null, status: STATUS_NEW })],
    });

    worker.use(
      http.put("/api/tasks/:taskId", async ({ params, request }) => {
        await delay(IN_FLIGHT_MS);

        const { note } = (await request.json()) as { note?: string };
        const task = getMockDb().tasks.find((candidate) => candidate.id === params.taskId)!;
        if (note !== undefined) task.note = note;

        return HttpResponse.json(task);
      }),
    );

    renderBoard();

    await page.getByRole("button", { name: "Update" }).first().click();

    const dialog = openDialog();
    await dialog.getByLabelText("Note").fill("Best song");
    await dialog.getByLabelText("Rate").fill("7");

    const submit = dialog.getByRole("button", { name: "Update" });
    await submit.click();

    // The dialog's submit button sits outside the form, so it only shows the
    // spinner when the form's submitting state is shared with it.
    await expect.element(submit).toHaveClass("after:loading");
    await expect.element(submit).toBeDisabled();

    await expect.poll(() => document.querySelector("dialog[open]"), poll).toBeNull();
    await expect.poll(() => cardWithTitle("In Rainbows")?.textContent, poll).toContain("Best song");
  });

  it("shows the save button's loading state while inserting", async () => {
    seedMockDb({ currentlyPlaying: createPlaybackState(), tasks: [] });

    worker.use(
      http.post("/api/tasks", async () => {
        await delay(IN_FLIGHT_MS);

        return HttpResponse.json({}, { status: 201 });
      }),
    );

    renderBoard(true);

    await expect.element(page.getByRole("button", { name: "Save" })).toBeVisible();
    await page.getByRole("button", { name: "Save" }).click();

    const dialog = openDialog();
    await dialog.getByLabelText("Note").fill("Great record");
    await dialog.getByLabelText("Rate").fill("9");

    const save = dialog.getByRole("button", { name: "Save" });
    await save.click();

    await expect.element(save).toHaveClass("after:loading");
    await expect.element(save).toBeDisabled();

    await expect.poll(() => document.querySelector("dialog[open]"), poll).toBeNull();
  });

  it("shows the delete button's loading state while removing", async () => {
    seedMockDb({ tasks: [createTask({ id: "task-1", title: "Kid A", status: STATUS_NEW })] });

    worker.use(
      http.delete("/api/tasks/:taskId", async () => {
        await delay(IN_FLIGHT_MS);

        return new HttpResponse(null, { status: 204 });
      }),
    );

    renderBoard();

    await expect.poll(() => cardWithTitle("Kid A"), poll).not.toBeNull();
    await page.getByRole("button", { name: "Delete" }).first().click();

    const dialog = openDialog();
    const remove = dialog.getByRole("button", { name: "Delete" });
    await remove.click();

    await expect.element(remove).toHaveClass("after:loading");
    await expect.element(remove).toBeDisabled();

    await expect.poll(() => document.querySelector("dialog[open]"), poll).toBeNull();
  });

  it("moves a task to another column when its status changes", async () => {
    seedMockDb({
      tasks: [createTask({ id: "task-1", title: "Kid A", status: STATUS_NEW })],
    });

    renderBoard();

    await page.getByRole("button", { name: "Update" }).first().click();

    const dialog = openDialog();
    await dialog.getByLabelText("Status").selectOptions(STATUS_REVIEWED);
    await dialog.getByRole("button", { name: "Update" }).click();

    await expect.poll(() => columnText("Reviewed"), poll).toContain("Kid A");
    expect(columnText("New")).not.toContain("Kid A");
  });

  it("refetches only the affected page when a task is updated", async () => {
    seedMockDb({ tasks: seedColumn(12) });
    const requestedPages: number[] = [];

    worker.use(
      http.get("/api/tasks", ({ request }) => {
        const url = new URL(request.url);
        const status = url.searchParams.get("status");
        const pageNumber = Number(url.searchParams.get("page") ?? 0);
        requestedPages.push(pageNumber);

        const tasks = getMockDb().tasks.filter((task) => task.status === status);
        const start = pageNumber * TASKS_PAGE_SIZE;

        return HttpResponse.json({
          hasNext: start + TASKS_PAGE_SIZE < tasks.length,
          items: tasks.slice(start, start + TASKS_PAGE_SIZE),
        });
      }),
    );

    renderBoard();

    await expect.element(page.getByText("New 01").first()).toBeVisible();
    columnButton("New", "Load more")?.click();
    await expect.element(page.getByText("New 11").first()).toBeVisible();
    requestedPages.length = 0;

    await page.getByRole("button", { name: "Update" }).first().click();

    const dialog = openDialog();
    await dialog.getByLabelText("Note").fill("Only this page");
    await dialog.getByRole("button", { name: "Update" }).click();

    await expect.poll(() => cardWithTitle("New 01")?.textContent, poll).toContain("Only this page");
    expect(requestedPages).toEqual([0]);
  });

  it("deletes a task after confirming the alert dialog", async () => {
    seedMockDb({
      tasks: [createTask({ id: "task-1", title: "Kid A", status: STATUS_NEW })],
    });

    renderBoard();

    await expect.poll(() => cardWithTitle("Kid A"), poll).not.toBeNull();

    await page.getByRole("button", { name: "Delete" }).first().click();
    await openDialog().getByRole("button", { name: "Delete" }).click();

    await expect.poll(() => cardWithTitle("Kid A"), poll).toBeNull();
  });

  it("only mounts dialog markup while a dialog is open and reopens after closing", async () => {
    seedMockDb({
      tasks: [createTask({ id: "task-1", title: "Kid A", status: STATUS_NEW })],
    });

    renderBoard();

    await expect.poll(() => cardWithTitle("Kid A"), poll).not.toBeNull();
    expect(document.querySelectorAll("dialog")).toHaveLength(0);

    await page.getByRole("button", { name: "Update" }).first().click();
    await expect.element(openDialog().getByLabelText("Note")).toBeVisible();

    await openDialog().getByRole("button", { name: "Close" }).first().click();
    await expect.poll(() => document.querySelectorAll("dialog").length, poll).toBe(0);

    await page.getByRole("button", { name: "Update" }).first().click();
    await expect.element(openDialog().getByLabelText("Note")).toBeVisible();
  });

  it("keeps the task when the delete dialog is dismissed", async () => {
    seedMockDb({
      tasks: [createTask({ id: "task-1", title: "Kid A", status: STATUS_NEW })],
    });

    renderBoard();

    await page.getByRole("button", { name: "Delete" }).first().click();
    await expect.poll(() => document.querySelector("dialog[open]"), poll).not.toBeNull();

    // The alert dialog offers two "Close" buttons (action + backdrop).
    await openDialog().getByRole("button", { name: "Close" }).first().click();

    await expect.poll(() => document.querySelector("dialog[open]"), poll).toBeNull();
    expect(cardWithTitle("Kid A")).not.toBeNull();
  });

  it("keeps an artist lookup error inside the dialog and retries it", async () => {
    seedMockDb({
      tasks: [createTask({ id: "task-1", title: "Kid A", status: STATUS_NEW })],
    });
    let attempts = 0;
    let fail = true;

    worker.use(
      http.get("/api/artists/details", () => {
        attempts += 1;

        if (fail) {
          return HttpResponse.json({ message: "Artist unavailable" }, { status: 500 });
        }

        return HttpResponse.json({
          artists: [{ albums: [], artistId: "artist-1" }],
          related: [],
        });
      }),
    );

    renderBoard();

    await expect.poll(() => cardWithTitle("Kid A"), poll).not.toBeNull();
    await page.getByRole("button", { name: "More" }).first().click();

    await expect
      .element(openDialog().getByText("Something went wrong", { exact: false }).first())
      .toBeVisible();
    expect(openDialog().getByText("Kid A").elements().length).toBeGreaterThan(0);

    fail = false;
    await openDialog().getByRole("button", { name: "Reload" }).first().click();

    await expect.poll(() => attempts, poll).toBeGreaterThanOrEqual(2);
    await expect
      .poll(() => openDialog().element().textContent, poll)
      .not.toContain("Something went wrong");
  });

  it("loads details in one aggregate request and caches them across reopens", async () => {
    seedMockDb({
      tasks: [createTask({ id: "task-1", title: "Kid A", status: STATUS_NEW })],
    });
    const detailRequests: string[] = [];
    const legacyRequests: string[] = [];

    worker.use(
      http.get("/api/artists/details", ({ request }) => {
        detailRequests.push(new URL(request.url).search);

        return HttpResponse.json({
          artists: [{ albums: getMockDb().albums, artistId: "artist-1" }],
          related: [],
        });
      }),
      http.get("/api/artists/:artistId/albums", () => {
        legacyRequests.push("artist-albums");
        return HttpResponse.json({ items: [] });
      }),
      http.get("/api/artists/related", () => {
        legacyRequests.push("related");
        return HttpResponse.json([]);
      }),
    );

    renderBoard();

    await expect.poll(() => cardWithTitle("Kid A"), poll).not.toBeNull();
    await page.getByRole("button", { name: "More" }).first().click();
    await expect.element(openDialog().getByText("In Rainbows").first()).toBeVisible();

    expect(detailRequests).toHaveLength(1);
    expect(legacyRequests).toHaveLength(0);

    await openDialog().getByRole("button", { name: "Close" }).first().click();
    await expect.poll(() => document.querySelectorAll("dialog").length, poll).toBe(0);

    await page.getByRole("button", { name: "More" }).first().click();
    await expect.element(openDialog().getByText("In Rainbows").first()).toBeVisible();

    expect(detailRequests).toHaveLength(1);
    expect(legacyRequests).toHaveLength(0);
  });
});

/**
 * The same actions, captured through Solid's dev diagnostic and attribution
 * channels and enforced against the co-located `task-actions.budget.json`.
 *
 * Each test is one user-visible interaction. `captureScenario` fails with the
 * offending diagnostics or re-runs as evidence; the scenario name is the
 * budget key in this file's budget, so a scenario without a budget fails
 * loudly.
 */
describe("reactive re-run budgets", () => {
  it("loads the dashboard within budget", async () => {
    seedMockDb({
      currentlyPlaying: createPlaybackState(),
      tasks: seedColumn(12),
    });
    delayMockedApi();

    await captureScenario(
      "dashboard-load",
      async () => {
        renderBoard(true);

        await expect.element(page.getByText("New 01").first()).toBeVisible();
        await expect.element(page.getByRole("button", { name: "Save" })).toBeVisible();
      },
      budget,
    );
  }, 20_000);

  it("loads one more page within budget", async () => {
    seedMockDb({ tasks: seedColumn(12) });

    renderBoard();
    await expect.element(page.getByText("New 01").first()).toBeVisible();

    await captureScenario(
      "tasks-load-more",
      async () => {
        columnButton("New", "Load more")?.click();

        await expect.element(page.getByText("New 11").first()).toBeVisible();
      },
      budget,
    );
  }, 20_000);

  it("updates a note within budget", async () => {
    seedMockDb({
      tasks: [
        createTask({ id: "task-1", note: null, rate: null, status: STATUS_NEW }),
        createTask({ id: "task-2", title: "Kid A", status: STATUS_NEW }),
      ],
    });

    renderBoard();
    await page.getByRole("button", { name: "Update" }).first().click();

    await captureScenario(
      "tasks-update-note",
      async () => {
        const dialog = openDialog();
        await dialog.getByLabelText("Note").fill("Best song");
        await dialog.getByLabelText("Rate").fill("7");
        await dialog.getByRole("button", { name: "Update" }).click();

        await expect
          .poll(() => cardWithTitle("In Rainbows")?.textContent, poll)
          .toContain("Best song");
      },
      budget,
    );
  }, 20_000);

  it("moves a task across columns within budget", async () => {
    seedMockDb({
      tasks: [createTask({ id: "task-1", title: "Kid A", status: STATUS_NEW })],
    });

    renderBoard();
    await page.getByRole("button", { name: "Update" }).first().click();

    await captureScenario(
      "tasks-move-status",
      async () => {
        const dialog = openDialog();
        await dialog.getByLabelText("Status").selectOptions(STATUS_REVIEWED);
        await dialog.getByRole("button", { name: "Update" }).click();

        await expect.poll(() => columnText("Reviewed"), poll).toContain("Kid A");
      },
      budget,
    );
  }, 20_000);

  it("reshuffles one column within budget", async () => {
    seedMockDb({ tasks: seedColumn(12) });

    renderBoard();
    await expect.element(page.getByRole("heading", { name: "New" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Load more" })).toBeVisible();

    // The reshuffle reloads the column from the server. Answer with the same
    // items and `hasNext: false`, so the "Load more" control disappearing is the
    // landing signal without inventing a new optimistic item.
    worker.use(
      http.get("/api/tasks", ({ request }) => {
        const url = new URL(request.url);
        const status = url.searchParams.get("status");
        const pageNumber = Number(url.searchParams.get("page") ?? 0);
        const tasks = getMockDb().tasks.filter((task) => task.status === status);
        const start = pageNumber * TASKS_PAGE_SIZE;

        return HttpResponse.json({
          hasNext: false,
          items: tasks.slice(start, start + TASKS_PAGE_SIZE),
        });
      }),
    );

    await captureScenario(
      "tasks-shuffle",
      async () => {
        columnButton("New", "Shuffle")?.click();

        await expect
          .poll(() => page.getByRole("button", { name: "Load more" }).elements().length, poll)
          .toBe(0);
      },
      budget,
    );
  }, 20_000);
});
