import {
  createSignal,
  createUniqueId,
  Errored,
  lazy,
  Loading,
  Show,
  type Component,
} from "solid-js";
import { Button } from "~/ui/button/button";
import { TrashIcon } from "~/ui/icons/trash-icon";
import { m } from "~/paraglide/messages.js";
import { InlineErrorFallback } from "~/modules/common/error-fallback";
import type { TaskResourceItem } from "../data-contexts/tasks-context";

const DeleteTaskDialog = lazy(() => import("./delete-task-dialog"));

type DeleteTaskDialogTriggerProps = {
  task: TaskResourceItem;
};

export const DeleteTaskDialogTrigger: Component<DeleteTaskDialogTriggerProps> = (props) => {
  const [open, setOpen] = createSignal(false, { name: "deleteTaskDialog.open" });
  const dialogId = createUniqueId();

  const onOpen = () => {
    setOpen(true);
  };

  const onClose = () => {
    setOpen(false);
  };

  const preload = () => DeleteTaskDialog.preload();

  return (
    <>
      <Button
        color="warning"
        onFocus={preload}
        onClick={onOpen}
        onPointerEnter={preload}
        size="sm"
        type="button"
      >
        <TrashIcon class="size-4" />
        {m.common_delete()}
      </Button>
      <Show when={open()}>
        <Errored fallback={InlineErrorFallback}>
          <Loading fallback={null}>
            <DeleteTaskDialog dialogId={dialogId} onClose={onClose} task={props.task} />
          </Loading>
        </Errored>
      </Show>
    </>
  );
};
