import { Show } from "solid-js";
import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { renderWithProviders } from "~/testing";
import { HttpResponse, http, worker } from "~/testing/msw";
import { AuthContextProvider, useAuthContext } from "./auth-context";

const SessionView = () => {
  const { session } = useAuthContext();

  return (
    <Show when={session()} fallback={<span>Signed out</span>}>
      <span>Signed in</span>
    </Show>
  );
};

const renderSession = () =>
  renderWithProviders(() => (
    <AuthContextProvider>
      <SessionView />
    </AuthContextProvider>
  ));

describe("AuthContextProvider", () => {
  it("renders the signed-out state when there is no session", async () => {
    renderSession();

    await expect.element(page.getByText("Signed out")).toBeVisible();
  });

  it("surfaces a session error instead of treating the user as signed out", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});

    worker.use(
      http.get("/api/auth/get-session", () =>
        HttpResponse.json({ message: "Session backend unavailable" }, { status: 500 }),
      ),
    );

    try {
      renderSession();

      await expect
        .element(page.getByText("Something went wrong: Session backend unavailable"))
        .toBeVisible();
      expect(page.getByText("Signed out").elements()).toHaveLength(0);
    } finally {
      errorLog.mockRestore();
    }
  });
});
