import { describe, expect, it } from "vite-plus/test";
import { renderUi } from "~/testing/render";
import { Avatar, AvatarContent, AvatarGroup } from "./avatar";

describe("Avatar", () => {
  it("applies the state classes", () => {
    const container = renderUi(() => (
      <>
        <Avatar online>
          <AvatarContent>ON</AvatarContent>
        </Avatar>
        <Avatar offline>
          <AvatarContent>OF</AvatarContent>
        </Avatar>
        <Avatar placeholder>
          <AvatarContent>PH</AvatarContent>
        </Avatar>
      </>
    ));

    const [online, offline, placeholder] = container.querySelectorAll(".avatar");
    expect(online).toHaveClass("avatar-online");
    expect(offline).toHaveClass("avatar-offline");
    expect(placeholder).toHaveClass("avatar-placeholder");
  });

  it("renders content children", () => {
    const container = renderUi(() => (
      <Avatar>
        <AvatarContent>JD</AvatarContent>
      </Avatar>
    ));

    expect(container.querySelector(".avatar > div")).toHaveTextContent("JD");
  });

  it("lays out a group of avatars", () => {
    const container = renderUi(() => (
      <AvatarGroup>
        <Avatar>
          <AvatarContent>A</AvatarContent>
        </Avatar>
        <Avatar>
          <AvatarContent>B</AvatarContent>
        </Avatar>
      </AvatarGroup>
    ));

    const group = container.querySelector(".avatar-group");
    expect(group).toHaveClass("avatar-group");
    expect(group?.querySelectorAll(".avatar")).toHaveLength(2);
  });
});
