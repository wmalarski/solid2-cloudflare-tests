import { describe, expect, it } from "vite-plus/test";
import { Button } from "../button/button";
import { renderUi } from "~/testing/render";
import { Tooltip, TooltipContent } from "./tooltip";

describe("Tooltip", () => {
  it("applies color, placement and open classes", () => {
    const container = renderUi(() => (
      <Tooltip color="primary" open placement="bottom">
        <Button>Hover me</Button>
        <TooltipContent>Tooltip text</TooltipContent>
      </Tooltip>
    ));

    const tooltip = container.querySelector(".tooltip");
    expect(tooltip).toHaveClass("tooltip-primary");
    expect(tooltip).toHaveClass("tooltip-bottom");
    expect(tooltip).toHaveClass("tooltip-open");
    expect(container.querySelector(".tooltip-content")).toHaveTextContent("Tooltip text");
  });

  it("is closed by default", () => {
    const container = renderUi(() => <Tooltip />);

    expect(container.querySelector(".tooltip")).not.toHaveClass("tooltip-open");
  });
});
