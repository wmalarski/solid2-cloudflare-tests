import { Loading } from "solid-js";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { expectScreenshot, renderWithProviders } from "~/testing";
import { HttpResponse, http, seedMockDb, worker } from "~/testing/msw";
import { CurrentlyPlayingContextProvider } from "../data-contexts/currently-playing-context";
import { TasksContextProvider } from "../data-contexts/tasks-context";
import { CurrentlyPlayingSection } from "./currently-playing-section";
import { createPlaybackState } from "../../tests/fixtures";

/**
 * Integration coverage for the currently playing card: it renders whatever the
 * mocked `/api/player/currently-playing` endpoint returns.
 */
const renderCurrentlyPlayingSection = () =>
  renderWithProviders(() => (
    <Loading>
      <TasksContextProvider>
        <CurrentlyPlayingContextProvider>
          <CurrentlyPlayingSection />
        </CurrentlyPlayingContextProvider>
      </TasksContextProvider>
    </Loading>
  ));

describe("CurrentlyPlayingSection", () => {
  it("renders the currently playing album from the mocked player endpoint", async () => {
    seedMockDb({ currentlyPlaying: createPlaybackState() });

    renderCurrentlyPlayingSection();

    await expect.element(page.getByText("In Rainbows").first()).toBeVisible();

    const cover = page.getByRole("img", { name: "In Rainbows" }).element();
    expect(cover).toHaveAttribute("loading", "eager");
    expect(cover).toHaveAttribute("decoding", "async");
  });

  it("keeps a failed currently playing request inside the section and retries it", async () => {
    seedMockDb({ currentlyPlaying: createPlaybackState() });
    let fail = true;

    worker.use(
      http.get("/api/player/currently-playing", () => {
        if (fail) {
          return HttpResponse.json({ message: "Player unavailable" }, { status: 500 });
        }

        return HttpResponse.json(createPlaybackState());
      }),
    );

    renderCurrentlyPlayingSection();

    await expect.element(page.getByText("Something went wrong", { exact: false })).toBeVisible();
    expect(page.getByText("In Rainbows").elements()).toHaveLength(0);

    fail = false;
    await page.getByRole("button", { name: "Reload" }).click();

    await expect.element(page.getByText("In Rainbows").first()).toBeVisible();
  });

  it("looks right with an album playing", async () => {
    seedMockDb({ currentlyPlaying: createPlaybackState() });

    renderCurrentlyPlayingSection();

    await expect.element(page.getByText("In Rainbows").first()).toBeVisible();

    await expectScreenshot("playing");
  });
});
