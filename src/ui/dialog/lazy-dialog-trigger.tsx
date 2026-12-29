import { dynamic, type JSX } from "@solidjs/web";
import {
  type Accessor,
  type Component,
  createSignal,
  Errored,
  Loading,
  omit,
  Show,
  untrack,
} from "solid-js";
import { Button, type ButtonProps } from "../button/button";
import { createDialogController, type DialogController } from "./dialog";

export type LazyDialogProps = {
  controller: DialogController;
  onClose: () => void;
};

export type LazyDialogComponent<Props extends LazyDialogProps> = Component<Props> & {
  preload: () => Promise<unknown>;
};

export type LazyDialogErrorFallback = (error: Accessor<unknown>, reset: () => void) => JSX.Element;

const propsOmit = ["children", "dialog", "dialogProps", "errorFallback", "signalName"] as const;

export type LazyDialogTriggerProps<Props extends LazyDialogProps> = Omit<
  ButtonProps,
  "onClick" | "onFocus" | "onPointerEnter" | "type"
> & {
  dialog: LazyDialogComponent<Props>;
  dialogProps: Omit<Props, keyof LazyDialogProps>;
  errorFallback: LazyDialogErrorFallback;
  children: JSX.Element;
  signalName: string;
};

export const LazyDialogTrigger = <Props extends LazyDialogProps>(
  props: LazyDialogTriggerProps<Props>,
): JSX.Element => {
  // The signal name is fixed configuration, not reactive state.
  const signalName = untrack(() => props.signalName);
  const [open, setOpen] = createSignal(false, { name: signalName });
  const controller = createDialogController();
  const DialogContent = dynamic(() => props.dialog, { static: true }) as Component<
    Omit<Props, keyof LazyDialogProps> & LazyDialogProps
  >;

  const onOpen = () => {
    setOpen(true);
  };

  const onClose = () => {
    setOpen(false);
  };

  const preload = () => props.dialog.preload();

  const buttonProps = omit(props, ...propsOmit);

  return (
    <>
      <Button
        {...buttonProps}
        onFocus={preload}
        onClick={onOpen}
        onPointerEnter={preload}
        type="button"
      >
        {props.children}
      </Button>
      <Show when={open()}>
        <Errored fallback={props.errorFallback}>
          <Loading fallback={null}>
            <DialogContent {...props.dialogProps} controller={controller} onClose={onClose} />
          </Loading>
        </Errored>
      </Show>
    </>
  );
};
