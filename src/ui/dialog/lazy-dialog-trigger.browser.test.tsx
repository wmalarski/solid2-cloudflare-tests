import { lazy, onSettled, type Component } from "solid-js";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { renderUi } from "~/testing/render";
import {
  Dialog,
  DialogActions,
  DialogBackdrop,
  DialogBox,
  DialogClose,
  DialogTitle,
} from "./dialog";
import { LazyDialogTrigger, type LazyDialogProps } from "./lazy-dialog-trigger";

type TestDialogProps = LazyDialogProps & {
  title: string;
};

const TestDialog: Component<TestDialogProps> = (props) => {
  onSettled(() => {
    props.controller.open();
  });

  return (
    <Dialog controller={props.controller} open onClose={props.onClose}>
      <DialogBox>
        <DialogTitle>{props.title}</DialogTitle>
        <DialogActions>
          <DialogClose />
        </DialogActions>
      </DialogBox>
      <DialogBackdrop />
    </Dialog>
  );
};

const LazyTestDialog = lazy(() => Promise.resolve({ default: TestDialog }));

describe("LazyDialogTrigger", () => {
  it("mounts the dialog lazily, opens it, and reopens it after closing", async () => {
    const container = renderUi(() => (
      <LazyDialogTrigger
        dialog={LazyTestDialog}
        dialogProps={{ title: "Lazy dialog" }}
        errorFallback={() => <span>Dialog failed to load</span>}
        signalName="test.lazyDialog.open"
      >
        Open lazy dialog
      </LazyDialogTrigger>
    ));

    expect(container.querySelector("dialog")).toBeNull();

    await page.getByRole("button", { name: "Open lazy dialog" }).click();
    await expect.element(page.getByRole("dialog")).toBeVisible();
    expect(page.getByText("Lazy dialog").elements().length).toBeGreaterThan(0);

    await page.getByRole("button", { name: "Close" }).first().click();
    await expect.poll(() => container.querySelectorAll("dialog").length).toBe(0);

    await page.getByRole("button", { name: "Open lazy dialog" }).click();
    await expect.element(page.getByRole("dialog")).toBeVisible();
  });
});
