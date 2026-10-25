import { describe, expect, it } from "vite-plus/test";
import { renderUi } from "~/testing/render";
import { List, ListColumn, ListRow } from "./list";

describe("List", () => {
  it("renders a list with rows and columns", () => {
    const container = renderUi(() => (
      <List>
        <ListRow>
          <ListColumn grow>Nude</ListColumn>
        </ListRow>
      </List>
    ));

    expect(container.querySelector("ul")).toHaveClass("list");
    expect(container.querySelector("li")).toHaveClass("list-row");
    expect(container.querySelector("div")).toHaveClass("list-col-grow");
  });

  it("applies the wrap class", () => {
    const container = renderUi(() => (
      <List>
        <ListRow>
          <ListColumn wrap>Title</ListColumn>
        </ListRow>
      </List>
    ));

    expect(container.querySelector("div")).toHaveClass("list-col-wrap");
  });
});
