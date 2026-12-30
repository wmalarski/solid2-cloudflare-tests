import type { JSX } from "@solidjs/web";
import {
  action,
  createOptimistic,
  createSignal,
  createUniqueId,
  onSettled,
  type Component,
} from "solid-js";
import { useHonoClientContext } from "~/integrations/hono-client/hono-client-context";
import { TaskFields } from "./task-fields";
import { taskFormSchema } from "../../contract";
import {
  parseFormException,
  parseFormValidationError,
  transformFormData,
  type FormIssues,
} from "~/ui/utils/forms";
import * as v from "valibot";
import { useTasksContext } from "../data-contexts/tasks-context";
import {
  Dialog,
  DialogActions,
  DialogBackdrop,
  DialogBox,
  DialogClose,
  DialogDescription,
  DialogTitle,
  type DialogController,
} from "~/ui/dialog/dialog";
import { m } from "~/paraglide/messages.js";
import { Button } from "~/ui/button/button";
import type { SimplifiedAlbum } from "@spotify/web-api-ts-sdk";
import { createTask } from "../api";

type FormSubmitEvent = Parameters<JSX.EventHandler<HTMLFormElement, SubmitEvent>>[0];

type InsertTaskDialogProps = {
  album: SimplifiedAlbum;
  controller: DialogController;
  onClose: () => void;
};

const InsertTaskDialog: Component<InsertTaskDialogProps> = (props) => {
  const formId = createUniqueId();

  const [submitting, setSubmitting] = createOptimistic(false, {
    name: "insertTaskDialog.submitting",
  });

  const onSubmitStart = () => {
    setSubmitting(true);
  };

  const onSubmitEnd = () => {
    setSubmitting(false);
  };

  const onSubmitSuccess = () => {
    props.controller.close();
  };

  onSettled(() => {
    props.controller.open();
  });

  return (
    <Dialog controller={props.controller} open onClose={props.onClose}>
      <DialogBox>
        <DialogTitle>{m.currently_playing_add_task_title()}</DialogTitle>
        <DialogDescription>{m.currently_playing_add_task_description()}</DialogDescription>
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
            {m.common_save()}
          </Button>
        </DialogActions>
      </DialogBox>
      <DialogBackdrop />
    </Dialog>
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

  const [issues, setIssues] = createSignal<FormIssues | undefined>(undefined, {
    name: "insertTaskDialog.issues",
  });

  const onSubmit = action(function* (event: FormSubmitEvent) {
    event.preventDefault();
    setIssues(undefined);
    props.onSubmitStart();

    try {
      const formData = new FormData(event.currentTarget);
      const parsed = v.safeParse(
        transformFormData(taskFormSchema, { numbers: ["rate"] }),
        formData,
      );

      if (!parsed.success) {
        setIssues(parseFormValidationError(parsed.issues));
        return;
      }

      yield createTask(honoClient, { albumId: props.album.id, ...parsed.output });

      tasksContext.columns[parsed.output.status].invalidateFromPage(0);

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

export default InsertTaskDialog;
