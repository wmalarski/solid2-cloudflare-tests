import type { Locator, Page } from "@playwright/test";
import {
  STATUS_IN_PROGRESS,
  STATUS_NEW,
  STATUS_REVIEWED,
} from "~/modules/dashboard/client/primitives/constansts";
import { createTask, type MockTask } from "~/modules/dashboard/tests/fixtures";
import { expect, test } from "./fixtures";
import { mockTaskBoard, resetMsw, startMsw, stopMsw } from "./msw-api";

/**
 * Task board E2E coverage.
 *
 * The board is authenticated content: the app only renders it when
 * `authClient.getSession()` returns a session, and a real session needs a
 * Spotify OAuth round-trip. `mockTaskBoard` therefore fulfils the session and
 * `/api/tasks` requests at the network boundary, while everything the user
 * touches — the production bundle, dialogs, forms, optimistic updates and
 * refreshes — runs for real.
 *
 * The HTTP mock is the same MSW handler set (and seeded mock DB) used by the
 * Vitest integration tests; `./msw-api.ts` runs it in Node and bridges it to
 * the browser. This suite is intentionally the complement of
 * `src/modules/dashboard/client/tasks/task-actions.test.tsx`: those mount individual
 * components; these boot the shipped app and walk through it like a user.
 */

test.beforeAll(startMsw);
test.afterAll(stopMsw);
test.afterEach(resetMsw);

/** The column wrapper: heading -> header row -> column. */
const column = (page: Page, heading: string): Locator =>
  page.getByRole("heading", { name: heading, exact: true }).locator("xpath=../..");

/** The card for a task, located by its title. */
const card = (page: Page, title: string): Locator =>
  page.locator("li").filter({ has: page.locator(".card-title", { hasText: title }) });

/** A card title scoped to one column, ignoring titles in closed dialogs. */
const cardTitle = (scope: Page | Locator, title: string): Locator =>
  scope.locator(".card-title", { hasText: title });

/** The value shown next to an `InfoRowItem` label inside a card. */
const infoValue = (taskCard: Locator, label: string): Locator =>
  taskCard
    .locator("span.font-semibold")
    .filter({ hasText: new RegExp(`^${label}$`) })
    .locator("xpath=following-sibling::span[1]");

const updateDialog = (page: Page): Locator =>
  page.getByRole("dialog").filter({ hasText: "Update task" });

const deleteDialog = (page: Page): Locator =>
  page.getByRole("dialog").filter({ hasText: "Delete task" });

/**
 * Stubs the API, opens the app and waits until the board has rendered the
 * first seeded task (if any), so tests never race the initial loading state.
 */
const openBoard = async (page: Page, tasks: MockTask[]) => {
  const board = await mockTaskBoard(page, tasks);

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "New", exact: true })).toBeVisible();

  const firstTask = tasks[0];
  if (firstTask) {
    await expect(cardTitle(page, firstTask.title)).toBeVisible();
  }

  return board;
};

test.describe("task board", () => {
  test("groups tasks into their status columns", async ({ page }) => {
    await openBoard(page, [
      createTask({ id: "new-1", title: "In Rainbows", status: STATUS_NEW }),
      createTask({ id: "progress-1", title: "Kid A", status: STATUS_IN_PROGRESS }),
      createTask({ id: "reviewed-1", title: "Amnesiac", status: STATUS_REVIEWED }),
    ]);

    await expect(cardTitle(column(page, "New"), "In Rainbows")).toBeVisible();
    await expect(cardTitle(column(page, "In progress"), "Kid A")).toBeVisible();
    await expect(cardTitle(column(page, "Reviewed"), "Amnesiac")).toBeVisible();

    // A task belongs to exactly one column.
    await expect(cardTitle(column(page, "New"), "Kid A")).toHaveCount(0);
    await expect(cardTitle(column(page, "In progress"), "Amnesiac")).toHaveCount(0);
    await expect(cardTitle(column(page, "Reviewed"), "In Rainbows")).toHaveCount(0);
  });

  test("updates a task's note and rate", async ({ page }) => {
    const board = await openBoard(page, [
      createTask({ id: "task-1", title: "In Rainbows", status: STATUS_NEW }),
    ]);

    const taskCard = card(page, "In Rainbows");
    await taskCard.getByRole("button", { name: "Update" }).click();

    const dialog = updateDialog(page);
    await dialog.getByLabel("Note").fill("Essential");
    await dialog.getByLabel("Rate").fill("9");
    await dialog.getByRole("button", { name: "Update" }).click();

    // The dialog closes immediately; the card updates optimistically and the
    // follow-up GET confirms the server copy.
    await expect(taskCard).toContainText("Essential");
    await expect(infoValue(taskCard, "Rate")).toHaveText("9");

    await expect
      .poll(() => board.requests.find((request) => request.method === "PUT")?.body)
      .toMatchObject({ note: "Essential", rate: 9, status: STATUS_NEW });
  });

  test("moves a task to another column when its status changes", async ({ page }) => {
    await openBoard(page, [createTask({ id: "task-1", title: "Kid A", status: STATUS_NEW })]);

    await card(page, "Kid A").getByRole("button", { name: "Update" }).click();

    const dialog = updateDialog(page);
    await dialog.getByLabel("Status").selectOption(STATUS_REVIEWED);
    await dialog.getByRole("button", { name: "Update" }).click();

    await expect(cardTitle(column(page, "Reviewed"), "Kid A")).toBeVisible();
    await expect(cardTitle(column(page, "New"), "Kid A")).toHaveCount(0);
    await expect(infoValue(card(page, "Kid A"), "Done at")).toBeVisible();
  });

  test("deletes a task after confirming the alert dialog", async ({ page }) => {
    const board = await openBoard(page, [
      createTask({ id: "task-1", title: "Kid A", status: STATUS_NEW }),
    ]);

    await card(page, "Kid A").getByRole("button", { name: "Delete" }).click();

    const dialog = deleteDialog(page);
    await expect(dialog).toBeVisible();

    await dialog.getByRole("button", { name: "Delete" }).click();

    await expect(card(page, "Kid A")).toHaveCount(0);
    await expect(cardTitle(column(page, "New"), "Kid A")).toHaveCount(0);

    await expect
      .poll(() => board.requests.filter((request) => request.method === "DELETE").length)
      .toBe(1);
    await expect.poll(() => board.tasks.length).toBe(0);
  });

  test("loads another page of a column", async ({ page }) => {
    const tasks = Array.from({ length: 12 }, (_, index) => {
      const suffix = String(index + 1).padStart(2, "0");

      return createTask({ id: `new-${suffix}`, title: `New ${suffix}`, status: STATUS_NEW });
    });

    const board = await openBoard(page, tasks);
    const newColumn = column(page, "New");
    const loadMore = newColumn.getByRole("button", { name: "Load more" });

    await expect(cardTitle(newColumn, "New 10")).toBeVisible();
    await expect(cardTitle(newColumn, "New 11")).toHaveCount(0);
    await expect(loadMore).toBeVisible();

    await loadMore.click();

    await expect(cardTitle(newColumn, "New 11")).toBeVisible();
    await expect(cardTitle(newColumn, "New 12")).toBeVisible();
    await expect(loadMore).toHaveCount(0);

    await expect
      .poll(
        () =>
          board.requests.filter(
            (request) =>
              request.method === "GET" && request.status === STATUS_NEW && request.page === 1,
          ).length,
      )
      .toBe(1);
  });

  test("reshuffles a column with a new seed", async ({ page }) => {
    const board = await openBoard(page, [
      createTask({ id: "new-1", title: "In Rainbows", status: STATUS_NEW }),
    ]);

    const firstPageRequests = () =>
      board.requests.filter(
        (request) =>
          request.method === "GET" && request.status === STATUS_NEW && request.page === 0,
      );

    // The initial load is recorded by the time the task is visible.
    const initialSeed = firstPageRequests()[0]?.startSeed;
    expect(typeof initialSeed).toBe("number");

    await column(page, "New").getByRole("button", { name: "Shuffle" }).click();

    await expect.poll(() => firstPageRequests().length).toBe(2);
    await expect(cardTitle(page, "In Rainbows")).toBeVisible();

    const seeds = firstPageRequests().map((request) => request.startSeed);
    expect(seeds.at(-1)).not.toBe(initialSeed);
  });
});
