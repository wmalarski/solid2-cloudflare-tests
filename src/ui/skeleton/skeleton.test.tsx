import { describe, expect, it } from "vite-plus/test";
import { renderUi } from "~/testing/render";
import { Skeleton } from "./skeleton";

describe("Skeleton", () => {
  it("renders a skeleton div", () => {
    const container = renderUi(() => <Skeleton />);

    expect(container.firstElementChild?.tagName).toBe("DIV");
    expect(container.firstElementChild).toHaveClass("skeleton");
  });

  it("merges custom sizing classes", () => {
    const container = renderUi(() => <Skeleton class="h-12 w-48" />);

    const skeleton = container.querySelector(".skeleton");
    expect(skeleton).toHaveClass("h-12");
    expect(skeleton).toHaveClass("w-48");
  });
});
