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
import { PlusIcon } from "~/ui/icons/plus-icon";
import { m } from "~/paraglide/messages.js";
import { InlineErrorFallback } from "~/modules/common/error-fallback";

const InsertTaskDialog = lazy(() => import("./insert-task-dialog"));

type InsertTaskDialogTriggerProps = {
  album: SimplifiedAlbum;
};

export const InsertTaskDialogTrigger: Component<InsertTaskDialogTriggerProps> = (props) => {
  const [open, setOpen] = createSignal(false, { name: "insertTaskDialog.open" });
  const dialogId = createUniqueId();

  const onOpen = () => {
    setOpen(true);
  };

  const onClose = () => {
    setOpen(false);
  };

  const preload = () => InsertTaskDialog.preload();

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
        <PlusIcon class="size-4" />
        {m.currently_playing_add_task_trigger()}
      </Button>
      <Show when={open()}>
        <Errored fallback={InlineErrorFallback}>
          <Loading fallback={null}>
            <InsertTaskDialog album={props.album} dialogId={dialogId} onClose={onClose} />
          </Loading>
        </Errored>
      </Show>
    </>
  );
};
