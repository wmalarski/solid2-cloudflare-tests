import { describe, expect, it } from "vite-plus/test";
import { renderUi } from "~/testing/render";
import { Badge } from "./badge";

describe("Badge", () => {
  it("renders its children", () => {
    const container = renderUi(() => <Badge>New</Badge>);

    expect(container.firstElementChild).toHaveTextContent("New");
    expect(container.firstElementChild?.tagName).toBe("DIV");
  });

  it("applies color, size and variant classes", () => {
    const container = renderUi(() => (
      <Badge color="success" size="lg" variant="outline">
        New
      </Badge>
    ));

    const badge = container.querySelector(".badge");
    expect(badge).toHaveClass("badge-success");
    expect(badge).toHaveClass("badge-lg");
    expect(badge).toHaveClass("badge-outline");
  });

  it("merges custom classes", () => {
    const container = renderUi(() => <Badge class="my-badge">New</Badge>);

    expect(container.querySelector(".badge")).toHaveClass("my-badge");
  });
});
