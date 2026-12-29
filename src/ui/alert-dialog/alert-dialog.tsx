import type { Component } from "solid-js";
import { m } from "~/paraglide/messages.js";
import { Button, type ButtonProps } from "../button/button";
import { FormError } from "../form-error/form-error";
import {
  Dialog,
  DialogActions,
  DialogBackdrop,
  DialogBox,
  DialogClose,
  DialogDescription,
  DialogTitle,
  type DialogController,
} from "../dialog/dialog";

type AlertDialogProps = {
  controller?: DialogController;
  description: string;
  error?: string;
  formId?: string;
  onClose?: () => void;
  onSave?: () => void;
  open?: boolean;
  title: string;
  isLoading?: boolean;
  submitColor?: ButtonProps["color"];
  submitLabel?: string;
};

export const AlertDialog: Component<AlertDialogProps> = (props) => {
  return (
    <Dialog controller={props.controller} open={props.open} onClose={props.onClose}>
      <DialogBox>
        <DialogTitle>{props.title}</DialogTitle>
        <DialogDescription>{props.description}</DialogDescription>
        <FormError message={props.error} />
        <DialogActions>
          <DialogClose />
          <Button
            color={props.submitColor ?? "primary"}
            disabled={props.isLoading}
            form={props.formId}
            isLoading={props.isLoading}
            onClick={props.onSave}
            type={props.onSave ? "button" : "submit"}
          >
            {props.submitLabel ?? m.common_save()}
          </Button>
        </DialogActions>
      </DialogBox>
      <DialogBackdrop />
    </Dialog>
  );
};
