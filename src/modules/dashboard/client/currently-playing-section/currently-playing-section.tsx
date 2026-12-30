import { createMemo, Errored, lazy, Loading, Show, type Component } from "solid-js";
import { useCurrentlyPlayingContext } from "../data-contexts/currently-playing-context";
import { Card, CardActions, CardBody } from "~/ui/card/card";
import { AlbumImage, AlbumInformationSection } from "../primitives/album-card-fragments";
import { InsertTaskDialogTrigger } from "../tasks/insert-task-dialog-trigger";
import { InlineErrorFallback } from "~/modules/common/error-fallback";
import { Skeleton } from "~/ui/skeleton/skeleton";
import { InfoIcon } from "~/ui/icons/info-icon";
import { m } from "~/paraglide/messages.js";
import { LazyDialogTrigger } from "~/ui/dialog/lazy-dialog-trigger";

const AlbumDetailsDialog = lazy(() => import("./details-dialog"), {
  export: "AlbumDetailsDialog",
});

export const CurrentlyPlayingSection: Component = () => {
  const currentlyPlayingContext = useCurrentlyPlayingContext();

  const album = createMemo(
    () => {
      const currentlyPlaying = currentlyPlayingContext();
      return currentlyPlaying && "album" in currentlyPlaying.item
        ? currentlyPlaying.item.album
        : null;
    },
    { name: "currentlyPlayingSection.album" },
  );

  return (
    <Errored fallback={InlineErrorFallback}>
      <Loading fallback={<CurrentlyPlayingSkeleton />}>
        <Show when={album()}>
          {(currentAlbum) => (
            <Card side size="xs" class="h-28">
              <AlbumImage
                images={currentAlbum().images}
                size={300}
                containerSize={112}
                sizes="7rem"
                alt={currentAlbum().name}
                loading="eager"
                fetchPriority="high"
              />
              <CardBody class="flex-row justify-between w-full">
                <AlbumInformationSection album={currentAlbum()} />
                <CardActions>
                  <InsertTaskDialogTrigger album={currentAlbum()} />
                  <LazyDialogTrigger
                    color="info"
                    dialog={AlbumDetailsDialog}
                    dialogProps={{ album: currentAlbum() }}
                    errorFallback={InlineErrorFallback}
                    signalName="albumDetailsDialog.open"
                    size="sm"
                  >
                    <InfoIcon class="size-4" />
                    {m.task_details_more()}
                  </LazyDialogTrigger>
                </CardActions>
              </CardBody>
            </Card>
          )}
        </Show>
      </Loading>
    </Errored>
  );
};

const CurrentlyPlayingSkeleton: Component = () => {
  return (
    <Card side size="xs" class="h-28" aria-hidden="true">
      <Skeleton class="h-28 w-28 min-w-28" />
      <CardBody class="flex-row justify-between w-full">
        <div class="flex flex-col gap-2">
          <Skeleton class="h-7 w-48" />
          <Skeleton class="h-5 w-32" />
          <Skeleton class="h-5 w-24" />
        </div>
        <CardActions>
          <Skeleton class="h-8 w-19" />
          <Skeleton class="h-8 w-19" />
        </CardActions>
      </CardBody>
    </Card>
  );
};
