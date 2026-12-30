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
import { useTasksContext, type TaskResourceItem } from "../data-contexts/tasks-context";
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
import { updateTask } from "../api";

type FormSubmitEvent = Parameters<JSX.EventHandler<HTMLFormElement, SubmitEvent>>[0];

type UpdateTaskDialogProps = {
  task: TaskResourceItem;
  page: number;
  controller: DialogController;
  onClose: () => void;
};

const UpdateTaskDialog: Component<UpdateTaskDialogProps> = (props) => {
  const formId = createUniqueId();

  const [submitting, setSubmitting] = createOptimistic(false, {
    name: "updateTaskDialog.submitting",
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
        <DialogTitle>{m.task_update_title()}</DialogTitle>
        <DialogDescription>{m.task_update_description()}</DialogDescription>
        <UpdateTaskForm
          formId={formId}
          pending={submitting()}
          onSubmitStart={onSubmitStart}
          onSubmitEnd={onSubmitEnd}
          onSubmitSuccess={onSubmitSuccess}
          page={props.page}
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
  page: number;
  pending: boolean;
  onSubmitStart: () => void;
  onSubmitEnd: () => void;
  onSubmitSuccess: () => void;
};

const UpdateTaskForm: Component<UpdateTaskFormProps> = (props) => {
  const honoClient = useHonoClientContext();
  const tasksContext = useTasksContext();

  const [issues, setIssues] = createSignal<FormIssues | undefined>(undefined, {
    name: "updateTaskDialog.issues",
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

      const status = props.task.status;

      yield updateTask(honoClient, props.task.id, parsed.output);

      if (status === parsed.output.status) {
        tasksContext.columns[status].invalidatePage(props.page);
      } else {
        tasksContext.columns[status].invalidateFromPage(props.page);
        tasksContext.columns[parsed.output.status].invalidateFromPage(0);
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
