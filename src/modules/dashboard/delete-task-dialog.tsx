import { action, createOptimistic, createSignal, onSettled, type Component } from "solid-js";
import { AlertDialog } from "~/ui/alert-dialog/alert-dialog";
import { closeDialog, openDialog } from "~/ui/dialog/dialog";
import { parseResponse } from "hono/client";
import { useHonoClientContext } from "~/integrations/hono-client/hono-client-context";
import { useTasksContext, type TaskResourceItem } from "./data-contexts/tasks-context";
import type { TaskStatus } from "./primitives/validation";
import { m } from "~/paraglide/messages.js";
import { parseFormException, type FormIssues } from "~/ui/utils/forms";

type DeleteTaskDialogProps = {
  task: TaskResourceItem;
  dialogId: string;
  onClose: () => void;
};

const DeleteTaskDialog: Component<DeleteTaskDialogProps> = (props) => {
  const honoClient = useHonoClientContext();
  const tasksContext = useTasksContext();

  const [submitting, setSubmitting] = createOptimistic(false);
  const [issues, setIssues] = createSignal<FormIssues>();

  onSettled(() => {
    openDialog(props.dialogId);
  });

  const deleteTask = action(function* () {
    setIssues(undefined);
    setSubmitting(true);

    try {
      const status = props.task.status as TaskStatus;

      yield parseResponse(
        honoClient.api.tasks[":taskId"].$delete({
          param: { taskId: props.task.id },
        }),
      );

      const tasksColumn = tasksContext.columns[status];
      yield tasksColumn.reload();

      closeDialog(props.dialogId);
    } catch (error) {
      setIssues(parseFormException(error));
    } finally {
      setSubmitting(false);
    }
  });

  const onSave = () => {
    void deleteTask();
  };

  return (
    <AlertDialog
      dialogId={props.dialogId}
      description={m.task_delete_description()}
      error={issues()?.error}
      isLoading={submitting()}
      onClose={props.onClose}
      onSave={onSave}
      open
      submitColor="warning"
      submitLabel={m.common_delete()}
      title={m.task_delete_title()}
    />
  );
};

export default DeleteTaskDialog;
