import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { Button } from "../button/button";
import {
  createDialogController,
  Dialog,
  DialogActions,
  DialogBackdrop,
  DialogBox,
  DialogClose,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "./dialog";

const meta = {
  title: "UI/Dialog",
  component: Dialog,
  tags: ["autodocs"],
  args: {
    id: "storybook-dialog",
  },
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Trigger: Story = {
  render: () => {
    const controller = createDialogController();

    return (
      <>
        <DialogTrigger color="primary" controller={controller}>
          Open dialog
        </DialogTrigger>
        <Dialog controller={controller} id="storybook-dialog-trigger">
          <DialogBox>
            <DialogTitle>Dialog title</DialogTitle>
            <DialogDescription>This dialog is opened through DialogTrigger.</DialogDescription>
            <DialogActions>
              <DialogClose />
              <Button color="primary" type="button">
                Confirm
              </Button>
            </DialogActions>
          </DialogBox>
          <DialogBackdrop />
        </Dialog>
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const dialog = canvasElement.querySelector("dialog")!;
    const dialogBox = within(dialog.querySelector(".modal-box") as HTMLElement);

    await userEvent.click(canvas.getByRole("button", { name: "Open dialog" }));
    await expect(dialog).toBeVisible();

    await userEvent.click(dialogBox.getByRole("button", { name: "Close" }));
    await expect(dialog).not.toBeVisible();
  },
};

export const Open: Story = {
  args: {
    open: true,
  },
  render: (args) => (
    <Dialog {...args}>
      <DialogBox>
        <DialogTitle>Dialog title</DialogTitle>
        <DialogDescription>Rendered with the open variant.</DialogDescription>
        <DialogActions>
          <DialogClose />
          <Button color="primary" type="button">
            Confirm
          </Button>
        </DialogActions>
      </DialogBox>
      <DialogBackdrop />
    </Dialog>
  ),
};

export const Positions: Story = {
  render: () => {
    const top = createDialogController();
    const bottom = createDialogController();
    const start = createDialogController();
    const end = createDialogController();

    return (
      <div class="flex flex-col gap-2">
        <DialogTrigger controller={top} variant="outline">
          Top
        </DialogTrigger>
        <DialogTrigger controller={bottom} variant="outline">
          Bottom
        </DialogTrigger>
        <DialogTrigger controller={start} variant="outline">
          Start
        </DialogTrigger>
        <DialogTrigger controller={end} variant="outline">
          End
        </DialogTrigger>

        <Dialog controller={top} id="storybook-dialog-top" vertical="top" open>
          <DialogBox>
            <DialogTitle>Top</DialogTitle>
            <DialogActions>
              <DialogClose />
            </DialogActions>
          </DialogBox>
          <DialogBackdrop />
        </Dialog>
        <Dialog controller={bottom} id="storybook-dialog-bottom" vertical="bottom" open>
          <DialogBox>
            <DialogTitle>Bottom</DialogTitle>
            <DialogActions>
              <DialogClose />
            </DialogActions>
          </DialogBox>
          <DialogBackdrop />
        </Dialog>
        <Dialog controller={start} id="storybook-dialog-start" horizontal="start" open>
          <DialogBox>
            <DialogTitle>Start</DialogTitle>
            <DialogActions>
              <DialogClose />
            </DialogActions>
          </DialogBox>
          <DialogBackdrop />
        </Dialog>
        <Dialog controller={end} id="storybook-dialog-end" horizontal="end" open>
          <DialogBox>
            <DialogTitle>End</DialogTitle>
            <DialogActions>
              <DialogClose />
            </DialogActions>
          </DialogBox>
          <DialogBackdrop />
        </Dialog>
      </div>
    );
  },
};
