import type { SimplifiedAlbum } from "@spotify/web-api-ts-sdk";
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
import { InfoIcon } from "~/ui/icons/info-icon";
import { m } from "~/paraglide/messages.js";
import { InlineErrorFallback } from "~/modules/common/error-fallback";
import type { TaskResourceItem } from "../data-contexts/tasks-context";

const TaskDetailsDialog = lazy(() => import("./details-dialog"), {
  export: "TaskDetailsDialog",
});
const AlbumDetailsDialog = lazy(() => import("./details-dialog"), {
  export: "AlbumDetailsDialog",
});

type TaskDetailsDialogTriggerProps = {
  task: TaskResourceItem;
};

export const TaskDetailsDialogTrigger: Component<TaskDetailsDialogTriggerProps> = (props) => {
  const [open, setOpen] = createSignal(false, { name: "taskDetailsDialog.open" });
  const dialogId = createUniqueId();

  const onOpen = () => {
    setOpen(true);
  };

  const onClose = () => {
    setOpen(false);
  };

  const preload = () => TaskDetailsDialog.preload();

  return (
    <>
      <Button
        color="info"
        onFocus={preload}
        onClick={onOpen}
        onPointerEnter={preload}
        size="sm"
        type="button"
      >
        <InfoIcon class="size-4" />
        {m.task_details_more()}
      </Button>
      <Show when={open()}>
        <Errored fallback={InlineErrorFallback}>
          <Loading fallback={null}>
            <TaskDetailsDialog dialogId={dialogId} onClose={onClose} task={props.task} />
          </Loading>
        </Errored>
      </Show>
    </>
  );
};

type AlbumDetailsDialogTriggerProps = {
  album: SimplifiedAlbum;
};

export const AlbumDetailsDialogTrigger: Component<AlbumDetailsDialogTriggerProps> = (props) => {
  const [open, setOpen] = createSignal(false, { name: "albumDetailsDialog.open" });
  const dialogId = createUniqueId();

  const onOpen = () => {
    setOpen(true);
  };

  const onClose = () => {
    setOpen(false);
  };

  const preload = () => AlbumDetailsDialog.preload();

  return (
    <>
      <Button
        color="info"
        onFocus={preload}
        onClick={onOpen}
        onPointerEnter={preload}
        size="sm"
        type="button"
      >
        <InfoIcon class="size-4" />
        {m.task_details_more()}
      </Button>
      <Show when={open()}>
        <Errored fallback={InlineErrorFallback}>
          <Loading fallback={null}>
            <AlbumDetailsDialog album={props.album} dialogId={dialogId} onClose={onClose} />
          </Loading>
        </Errored>
      </Show>
    </>
  );
};
