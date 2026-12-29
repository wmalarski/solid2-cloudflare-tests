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
import { TaskFields, taskFieldsSchema } from "./task-fields";
import {
  parseFormException,
  parseFormValidationError,
  transformFormData,
  type FormIssues,
} from "~/ui/utils/forms";
import * as v from "valibot";
import { useTasksContext, type TaskResourceItem } from "./data-contexts/tasks-context";
import {
  closeDialog,
  Dialog,
  DialogActions,
  DialogBackdrop,
  DialogBox,
  DialogClose,
  DialogDescription,
  DialogTitle,
  openDialog,
} from "~/ui/dialog/dialog";
import { m } from "~/paraglide/messages.js";
import { Button } from "~/ui/button/button";
import { parseResponse } from "hono/client";
import type { TaskStatus } from "./primitives/validation";

type FormSubmitEvent = Parameters<JSX.EventHandler<HTMLFormElement, SubmitEvent>>[0];

type UpdateTaskDialogProps = {
  task: TaskResourceItem;
  dialogId: string;
  onClose: () => void;
};

const UpdateTaskDialog: Component<UpdateTaskDialogProps> = (props) => {
  const formId = createUniqueId();

  const [submitting, setSubmitting] = createOptimistic(false);

  const onSubmitStart = () => {
    setSubmitting(true);
  };

  const onSubmitEnd = () => {
    setSubmitting(false);
  };

  const onSubmitSuccess = () => {
    closeDialog(props.dialogId);
  };

  onSettled(() => {
    openDialog(props.dialogId);
  });

  return (
    <Dialog id={props.dialogId} open onClose={props.onClose}>
      <DialogBox>
        <DialogTitle>{m.task_update_title()}</DialogTitle>
        <DialogDescription>{m.task_update_description()}</DialogDescription>
        <UpdateTaskForm
          formId={formId}
          pending={submitting()}
          onSubmitStart={onSubmitStart}
          onSubmitEnd={onSubmitEnd}
          onSubmitSuccess={onSubmitSuccess}
          task={props.task}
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
            {m.common_update()}
          </Button>
        </DialogActions>
      </DialogBox>
      <DialogBackdrop />
    </Dialog>
  );
};

type UpdateTaskFormProps = {
  formId: string;
  task: TaskResourceItem;
  pending: boolean;
  onSubmitStart: () => void;
  onSubmitEnd: () => void;
  onSubmitSuccess: () => void;
};

const UpdateTaskForm: Component<UpdateTaskFormProps> = (props) => {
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

      const status = props.task.status as TaskStatus;

      yield parseResponse(
        honoClient.api.tasks[":taskId"].$put({
          param: { taskId: props.task.id },
          json: parsed.output,
        }),
      );

      yield tasksContext.columns[status].reload();

      if (status !== parsed.output.status) {
        yield tasksContext.columns[parsed.output.status].reload();
      }

      props.onSubmitSuccess();
    } catch (error) {
      setIssues(parseFormException(error));
    } finally {
      props.onSubmitEnd();
    }
  });

  return (
    <form onSubmit={onSubmit} id={props.formId}>
      <TaskFields pending={props.pending} initialValues={props.task} issues={issues()} />
    </form>
  );
};

export default UpdateTaskDialog;
