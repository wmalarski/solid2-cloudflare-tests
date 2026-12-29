import { action, createOptimistic, createSignal, onSettled, type Component } from "solid-js";
import { AlertDialog } from "~/ui/alert-dialog/alert-dialog";
import type { DialogController } from "~/ui/dialog/dialog";
import { parseResponse } from "hono/client";
import { useHonoClientContext } from "~/integrations/hono-client/hono-client-context";
import { useTasksContext, type TaskResourceItem } from "../data-contexts/tasks-context";
import { m } from "~/paraglide/messages.js";
import { parseFormException, type FormIssues } from "~/ui/utils/forms";

type DeleteTaskDialogProps = {
  task: TaskResourceItem;
  controller: DialogController;
  onClose: () => void;
};

const DeleteTaskDialog: Component<DeleteTaskDialogProps> = (props) => {
  const honoClient = useHonoClientContext();
  const tasksContext = useTasksContext();

  const [submitting, setSubmitting] = createOptimistic(false);
  const [issues, setIssues] = createSignal<FormIssues>();

  onSettled(() => {
    props.controller.open();
  });

  const deleteTask = action(function* () {
    setIssues(undefined);
    setSubmitting(true);

    try {
      const status = props.task.status;

      yield parseResponse(
        honoClient.api.tasks[":taskId"].$delete({
          param: { taskId: props.task.id },
        }),
      );

      const tasksColumn = tasksContext.columns[status];
      yield tasksColumn.reload();

      props.controller.close();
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
      controller={props.controller}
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
