import { action, createOptimistic, createSignal, onSettled, type Component } from "solid-js";
import { AlertDialog } from "~/ui/alert-dialog/alert-dialog";
import type { DialogController } from "~/ui/dialog/dialog";
import { useHonoClientContext } from "~/integrations/hono-client/hono-client-context";
import { useTasksContext, type TaskResourceItem } from "../data-contexts/tasks-context";
import { m } from "~/paraglide/messages.js";
import { parseFormException, type FormIssues } from "~/ui/utils/forms";
import { deleteTask } from "../api";

type DeleteTaskDialogProps = {
  task: TaskResourceItem;
  page: number;
  controller: DialogController;
  onClose: () => void;
};

const DeleteTaskDialog: Component<DeleteTaskDialogProps> = (props) => {
  const honoClient = useHonoClientContext();
  const tasksContext = useTasksContext();

  const [submitting, setSubmitting] = createOptimistic(false, {
    name: "deleteTaskDialog.submitting",
  });
  const [issues, setIssues] = createSignal<FormIssues | undefined>(undefined, {
    name: "deleteTaskDialog.issues",
  });

  onSettled(() => {
    props.controller.open();
  });

  const deleteTaskAction = action(function* () {
    setIssues(undefined);
    setSubmitting(true);

    try {
      const status = props.task.status;

      yield deleteTask(honoClient, props.task.id);

      tasksContext.columns[status].invalidateFromPage(props.page);

      props.controller.close();
    } catch (error) {
      setIssues(parseFormException(error));
    } finally {
      setSubmitting(false);
    }
  });

  const onSave = () => {
    void deleteTaskAction();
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
