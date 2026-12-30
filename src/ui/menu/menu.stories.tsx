import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { createSignal } from "solid-js";
import { Menu, MenuDropdown, MenuDropdownToggle, MenuItem, MenuTitle } from "./menu";

const meta = {
  title: "UI/Menu",
  component: Menu,
  tags: ["autodocs"],
  args: {
    class: "w-56 bg-base-200 rounded-box",
  },
} satisfies Meta<typeof Menu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Menu {...args}>
      <MenuTitle>Tasks</MenuTitle>
      <MenuItem>
        <a href="#new">New</a>
      </MenuItem>
      <MenuItem behaviour="active">
        <a href="#in-progress">In progress</a>
      </MenuItem>
      <MenuItem behaviour="disabled">
        <a href="#reviewed">Reviewed</a>
      </MenuItem>
      <MenuItem>
        <MenuDropdownToggle>More</MenuDropdownToggle>
        <MenuDropdown>
          <li>
            <a href="#archive">Archive</a>
          </li>
          <li>
            <a href="#delete">Delete</a>
          </li>
        </MenuDropdown>
      </MenuItem>
    </Menu>
  ),
};

/**
 * `Menu` is presentational: the consumer owns the dropdown's open state. This
 * story wires it to a signal so the toggle can be exercised in Storybook.
 */
export const ControlledDropdown: Story = {
  name: "Controlled dropdown",
  render: (args) => {
    const [open, setOpen] = createSignal(false, { name: "menuStory.open" });

    return (
      <Menu {...args}>
        <MenuTitle>Tasks</MenuTitle>
        <MenuItem>
          <a href="#new">New</a>
        </MenuItem>
        <MenuItem behaviour="active">
          <a href="#in-progress">In progress</a>
        </MenuItem>
        <MenuItem behaviour="disabled">
          <a href="#reviewed">Reviewed</a>
        </MenuItem>
        <MenuItem>
          <MenuDropdownToggle show={open()} onClick={() => setOpen((value) => !value)}>
            More
          </MenuDropdownToggle>
          <MenuDropdown show={open()}>
            <li>
              <a href="#archive">Archive</a>
            </li>
            <li>
              <a href="#delete">Delete</a>
            </li>
          </MenuDropdown>
        </MenuItem>
      </Menu>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const dropdown = canvasElement.querySelector(".menu-dropdown")!;

    await expect(dropdown).not.toBeVisible();

    await userEvent.click(canvas.getByText("More"));
    await expect(dropdown).toBeVisible();

    await userEvent.click(canvas.getByText("More"));
    await expect(dropdown).not.toBeVisible();
  },
};

export const Horizontal: Story = {
  args: {
    direction: "horizontal",
  },
  render: (args) => (
    <Menu {...args}>
      <MenuItem>
        <a href="#one">One</a>
      </MenuItem>
      <MenuItem>
        <a href="#two">Two</a>
      </MenuItem>
      <MenuItem>
        <a href="#three">Three</a>
      </MenuItem>
    </Menu>
  ),
};

export const Sizes: Story = {
  args: {
    size: "lg",
  },
};
