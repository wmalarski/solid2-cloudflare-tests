import type { SimplifiedAlbum } from "@spotify/web-api-ts-sdk";
import { lazy, type Component } from "solid-js";
import { PlusIcon } from "~/ui/icons/plus-icon";
import { m } from "~/paraglide/messages.js";
import { InlineErrorFallback } from "~/modules/common/error-fallback";
import { LazyDialogTrigger } from "~/ui/dialog/lazy-dialog-trigger";

const InsertTaskDialog = lazy(() => import("./insert-task-dialog"));

type InsertTaskDialogTriggerProps = {
  album: SimplifiedAlbum;
};

export const InsertTaskDialogTrigger: Component<InsertTaskDialogTriggerProps> = (props) => {
  return (
    <LazyDialogTrigger
      color="secondary"
      dialog={InsertTaskDialog}
      dialogProps={{ album: props.album }}
      errorFallback={InlineErrorFallback}
      signalName="insertTaskDialog.open"
      size="sm"
    >
      <PlusIcon class="size-4" />
      {m.currently_playing_add_task_trigger()}
    </LazyDialogTrigger>
  );
};
