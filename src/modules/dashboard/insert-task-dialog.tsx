import type { JSX } from "@solidjs/web";
import { action, createOptimistic, createSignal, createUniqueId, type Component } from "solid-js";
import { useHonoClientContext } from "~/integrations/hono-client/hono-client-context";
import { TaskFields, taskFieldsSchema } from "./task-fields";
import {
  parseFormException,
  parseFormValidationError,
  transformFormData,
  type FormIssues,
} from "~/ui/utils/forms";
import * as v from "valibot";
import { useTasksContext } from "./data-contexts/tasks-context";
import {
  closeDialog,
  Dialog,
  DialogActions,
  DialogBackdrop,
  DialogBox,
  DialogClose,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "~/ui/dialog/dialog";
import { PlusIcon } from "~/ui/icons/plus-icon";
import { useI18n } from "~/integrations/i18n";
import { Button } from "~/ui/button/button";
import { parseResponse } from "hono/client";
import type { SimplifiedAlbum } from "@spotify/web-api-ts-sdk";

type FormSubmitEvent = Parameters<JSX.EventHandler<HTMLFormElement, SubmitEvent>>[0];

type InsertTaskDialogProps = {
  album: SimplifiedAlbum;
};

export const InsertTaskDialog: Component<InsertTaskDialogProps> = (props) => {
  const { t } = useI18n();

  const formId = createUniqueId();
  const dialogId = createUniqueId();

  const [submitting, setSubmitting] = createOptimistic(false);

  const onSubmitStart = () => {
    setSubmitting(true);
  };

  const onSubmitEnd = () => {
    setSubmitting(false);
  };

  const onSubmitSuccess = () => {
    closeDialog(dialogId);
  };

  return (
    <>
      <DialogTrigger color="secondary" size="sm" for={dialogId}>
        <PlusIcon class="size-4" />
        {t("currentlyPlaying.addTask.trigger")}
      </DialogTrigger>
      <Dialog id={dialogId}>
        <DialogBox>
          <DialogTitle>{t("currentlyPlaying.addTask.title")}</DialogTitle>
          <DialogDescription>{t("currentlyPlaying.addTask.description")}</DialogDescription>
          <InsertTaskForm
            album={props.album}
            formId={formId}
            pending={submitting()}
            onSubmitStart={onSubmitStart}
            onSubmitEnd={onSubmitEnd}
            onSubmitSuccess={onSubmitSuccess}
          />
          <DialogActions>
            <DialogClose />
            <Button
              color="primary"
              disabled={submitting()}
              form={formId}
              isLoading={submitting()}
              type="submit"
            >
              {t("common.save")}
            </Button>
          </DialogActions>
        </DialogBox>
        <DialogBackdrop />
      </Dialog>
    </>
  );
};

type InsertTaskFormProps = {
  formId: string;
  album: SimplifiedAlbum;
  pending: boolean;
  onSubmitStart: () => void;
  onSubmitSuccess: () => void;
  onSubmitEnd: () => void;
};

const InsertTaskForm: Component<InsertTaskFormProps> = (props) => {
  const honoClient = useHonoClientContext();
  const tasksContext = useTasksContext();

  const [issues, setIssues] = createSignal<FormIssues>();

  const onSubmit = action(function* (event: FormSubmitEvent) {
    event.preventDefault();
    setIssues(undefined);
    props.onSubmitStart();

    try {
      const formData = new FormData(event.currentTarget);
      const parsed = v.safeParse(
        transformFormData(taskFieldsSchema, { numbers: ["rate"] }),
        formData,
      );

      if (!parsed.success) {
        setIssues(parseFormValidationError(parsed.issues));
        return;
      }

      yield parseResponse(
        honoClient.api.tasks.$post({
          json: { albumId: props.album.id, ...parsed.output },
        }),
      );

      const status = parsed.output.status;
      yield tasksContext.columns[status].reload();

      props.onSubmitSuccess();
    } catch (error) {
      setIssues(parseFormException(error));
    } finally {
      props.onSubmitEnd();
    }
  });

  return (
    <form onSubmit={onSubmit} id={props.formId}>
      <TaskFields pending={props.pending} issues={issues()} />
    </form>
  );
};
