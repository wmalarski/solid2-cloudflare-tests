import type { Component } from "solid-js";
import { useI18n } from "~/integrations/i18n";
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
} from "../dialog/dialog";

type AlertDialogProps = {
  description: string;
  dialogId: string;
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
  const { t } = useI18n();

  return (
    <Dialog open={props.open} onClose={props.onClose} id={props.dialogId}>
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
            {props.submitLabel ?? t("common.save")}
          </Button>
        </DialogActions>
      </DialogBox>
      <DialogBackdrop />
    </Dialog>
  );
};
