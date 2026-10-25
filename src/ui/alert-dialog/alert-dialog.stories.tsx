import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { AlertDialog } from "./alert-dialog";

const meta = {
  title: "UI/AlertDialog",
  component: AlertDialog,
  tags: ["autodocs"],
  args: {
    description: "This action cannot be undone.",
    dialogId: "storybook-alert-dialog",
    open: true,
    submitColor: "error",
    submitLabel: "Delete",
    title: "Delete task",
  },
} satisfies Meta<typeof AlertDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ConfirmsDelete: Story = {
  name: "Confirms delete",
  args: {
    onSave: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole("button", { name: "Delete" }));

    await expect(args.onSave).toHaveBeenCalledOnce();
  },
};

export const Loading: Story = {
  args: {
    isLoading: true,
  },
};
