import type { ComponentProps } from "@solidjs/web";
import { type Component, omit } from "solid-js";
import { m } from "~/paraglide/messages.js";
import { Button } from "../button/button";
import type { ComponentPropsWithClass, ComponentVariantProps } from "../utils/types";
import {
  modalActionRecipe,
  modalBackdropRecipe,
  modalBoxRecipe,
  modalDescriptionRecipe,
  modalRecipe,
  modalTitleRecipe,
} from "./dialog.recipe";

export type DialogController = {
  ref: (element: HTMLDialogElement) => void;
  open: () => void;
  close: () => void;
};

export const createDialogController = (): DialogController => {
  let element: HTMLDialogElement | undefined;

  return {
    ref: (nextElement) => {
      element = nextElement;
    },
    open: () => {
      if (element && !element.open) {
        element.showModal();
      }
    },
    close: () => {
      if (element?.open) {
        element.close();
      }
    },
  };
};

export type DialogProps = ComponentVariantProps<"dialog", typeof modalRecipe> & {
  controller?: DialogController;
};

export const Dialog: Component<DialogProps> = (props) => {
  const withoutVariants = omit(props, "open", "horizontal", "vertical", "controller");
  return (
    <dialog
      {...withoutVariants}
      ref={props.controller ? [props.controller.ref, props.ref] : props.ref}
      style={{ transition: "none" }}
      class={modalRecipe({
        class: props.class,
        horizontal: props.horizontal,
        open: props.open,
        vertical: props.vertical,
      })}
    />
  );
};

export type DialogTriggerProps = ComponentPropsWithClass<
  typeof Button,
  {
    controller: DialogController;
    onClick?: (event: MouseEvent) => void;
  }
>;

export const DialogTrigger: Component<DialogTriggerProps> = (props) => {
  const withoutProps = omit(props, "controller", "onClick");

  const onClick: ComponentProps<"button">["onClick"] = (event) => {
    props.onClick?.(event);
    props.controller.open();
  };

  return <Button {...withoutProps} onClick={onClick} type="button" />;
};

export type DialogBoxProps = ComponentPropsWithClass<"div">;

export const DialogBox: Component<DialogBoxProps> = (props) => {
  return <div {...props} class={modalBoxRecipe({ class: props.class })} />;
};

export type DialogTitleProps = ComponentPropsWithClass<"h3">;

export const DialogTitle: Component<DialogTitleProps> = (props) => {
  // oxlint-disable-next-line heading-has-content
  return <h3 {...props} class={modalTitleRecipe({ class: props.class })} />;
};

export type DialogDescriptionProps = ComponentPropsWithClass<"p">;

export const DialogDescription: Component<DialogDescriptionProps> = (props) => {
  return <p {...props} class={modalDescriptionRecipe({ class: props.class })} />;
};

export type DialogBackdropProps = ComponentPropsWithClass<"form">;

export const DialogBackdrop: Component<DialogBackdropProps> = (props) => {
  return (
    <form {...props} class={modalBackdropRecipe({ class: props.class })} method="dialog">
      <button type="submit">{m.common_close_dialog()}</button>
    </form>
  );
};

export type DialogCloseProps = Omit<ComponentPropsWithClass<typeof Button>, "children">;

export const DialogClose: Component<DialogCloseProps> = (props) => {
  return (
    <form method="dialog">
      <Button {...props}>{m.common_close_dialog()}</Button>
    </form>
  );
};

export type DialogActionsProps = ComponentPropsWithClass<"div">;

export const DialogActions: Component<DialogActionsProps> = (props) => {
  return <div {...props} class={modalActionRecipe({ class: props.class })} />;
};
