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
import { PencilIcon } from "~/ui/icons/pencil-icon";
import { m } from "~/paraglide/messages.js";
import { InlineErrorFallback } from "~/modules/common/error-fallback";
import type { TaskResourceItem } from "../data-contexts/tasks-context";

const UpdateTaskDialog = lazy(() => import("./update-task-dialog"));

type UpdateTaskDialogTriggerProps = {
  task: TaskResourceItem;
};

export const UpdateTaskDialogTrigger: Component<UpdateTaskDialogTriggerProps> = (props) => {
  const [open, setOpen] = createSignal(false, { name: "updateTaskDialog.open" });
  const dialogId = createUniqueId();

  const onOpen = () => {
    setOpen(true);
  };

  const onClose = () => {
    setOpen(false);
  };

  const preload = () => UpdateTaskDialog.preload();

  return (
    <>
      <Button
        color="secondary"
        onFocus={preload}
        onClick={onOpen}
        onPointerEnter={preload}
        size="sm"
        type="button"
      >
        <PencilIcon class="size-4" />
        {m.common_update()}
      </Button>
      <Show when={open()}>
        <Errored fallback={InlineErrorFallback}>
          <Loading fallback={null}>
            <UpdateTaskDialog dialogId={dialogId} onClose={onClose} task={props.task} />
          </Loading>
        </Errored>
      </Show>
    </>
  );
};
