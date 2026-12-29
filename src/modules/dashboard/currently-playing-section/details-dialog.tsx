import {
  createMemo,
  createSignal,
  createUniqueId,
  Errored,
  For,
  Loading,
  onCleanup,
  Repeat,
  Show,
  type Component,
} from "solid-js";
import type { Image, SimplifiedArtist } from "@spotify/web-api-ts-sdk";
import { type TaskResourceItem } from "../data-contexts/tasks-context";
import {
  Dialog,
  DialogActions,
  DialogBackdrop,
  DialogBox,
  DialogClose,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "~/ui/dialog/dialog";
import { formatArtistsNames, formatDate } from "~/integrations/i18n/formatters";
import { m } from "~/paraglide/messages.js";
import type { SimplifiedAlbum } from "@spotify/web-api-ts-sdk";
import { parseImages, parseSimplifiedArtist } from "../primitives/parsers";
import { AlbumImage, AlbumInformationSection } from "../primitives/album-card-fragments";

import { InfoRowContainer, InfoRowItem } from "~/ui/info-row/info-row";

import { useHonoClientContext } from "~/integrations/hono-client/hono-client-context";
import { parseResponse } from "hono/client";
import { Card, CardActions, CardBody } from "~/ui/card/card";
import { InsertTaskDialog } from "../insert-task-dialog";
import { InfoIcon } from "~/ui/icons/info-icon";
import { StartAlbumPlaybackButton } from "../primitives/start-playback-button";
import { Skeleton } from "~/ui/skeleton/skeleton";
import { InlineErrorFallback } from "~/modules/common/error-fallback";

type TaskDetailsDialogProps = {
  task: TaskResourceItem;
};

export const TaskDetailsDialog: Component<TaskDetailsDialogProps> = (props) => {
  return (
    <DetailsDialog
      artists={parseSimplifiedArtist(props.task.spotifyArtists)}
      images={parseImages(props.task.preview)}
      name={props.task.title}
      relaseDate={props.task.releaseDate}
      spotifyId={props.task.spotifyId}
    />
  );
};

type AlbumDetailsDialogProps = {
  album: SimplifiedAlbum;
};

export const AlbumDetailsDialog: Component<AlbumDetailsDialogProps> = (props) => {
  return (
    <DetailsDialog
      artists={props.album.artists}
      images={props.album.images}
      name={props.album.name}
      relaseDate={props.album.release_date}
      spotifyId={props.album.id}
    />
  );
};

type DetailsDialogProps = {
  spotifyId: string;
  relaseDate: string | null;
  name: string;
  images: Image[];
  artists: SimplifiedArtist[];
};

const DetailsDialog: Component<DetailsDialogProps> = (props) => {
  const dialogId = createUniqueId();

  const [open, setOpen] = createSignal(false);

  const onClose = () => {
    setOpen(false);
  };

  const onOpen = () => {
    setOpen(true);
  };

  return (
    <>
      <DialogTrigger color="info" size="sm" for={dialogId} onClick={onOpen}>
        <InfoIcon class="size-4" />
        {m.task_details_more()}
      </DialogTrigger>
      <Dialog id={dialogId} open={open()} onClose={onClose}>
        <DialogBox>
          <AlbumImage images={props.images} size={640} alt={props.name} />
          <DialogTitle class="pt-4">{props.name}</DialogTitle>
          <DialogDescription>{formatArtistsNames(props.artists)}</DialogDescription>
          <InfoRowContainer>
            <InfoRowItem
              name={m.task_release_date()}
              value={props.relaseDate ? formatDate(props.relaseDate) : undefined}
            />
          </InfoRowContainer>
          <Show when={open()}>
            <div class="flex flex-col gap-4 pt-4">
              <For each={props.artists}>
                {(artist) => <ArtistAlbumsList name={artist.name} artistId={artist.id} />}
              </For>
              <RelatedArtistAlbumsList artistIds={props.artists.map((artist) => artist.id)} />
            </div>
          </Show>
          <DialogActions>
            <DialogClose />
          </DialogActions>
        </DialogBox>
        <DialogBackdrop />
      </Dialog>
    </>
  );
};

type ArtistAlbumsListProps = {
  artistId: string;
  name: string;
};

const ArtistAlbumsList: Component<ArtistAlbumsListProps> = (props) => {
  const honoClient = useHonoClientContext();

  const artistAlbums = createMemo(
    () => {
      const controller = new AbortController();
      onCleanup(() => controller.abort());

      return parseResponse(
        honoClient.api.artists[":artistId"].albums.$get(
          { param: { artistId: props.artistId } },
          { init: { signal: controller.signal } },
        ),
      );
    },
    { name: "detailsDialog.artistAlbums.resource" },
  );

  return (
    <Errored fallback={InlineErrorFallback}>
      <Loading fallback={<SkeletonList />}>
        <AlbumsList albums={artistAlbums()?.items ?? []} name={props.name} />
      </Loading>
    </Errored>
  );
};

type RelatedArtistAlbumsListProps = {
  artistIds: string[];
};

const RelatedArtistAlbumsList: Component<RelatedArtistAlbumsListProps> = (props) => {
  const honoClient = useHonoClientContext();

  const relatedArtistsAndAlbums = createMemo(
    () => {
      const controller = new AbortController();
      onCleanup(() => controller.abort());

      return parseResponse(
        honoClient.api.artists.related.$get(
          { query: { artistIds: props.artistIds.join(",") } },
          { init: { signal: controller.signal } },
        ),
      );
    },
    { name: "detailsDialog.relatedArtistsAndAlbums.resource" },
  );

  return (
    <Errored fallback={InlineErrorFallback}>
      <Loading fallback={<SkeletonList />}>
        <For each={relatedArtistsAndAlbums()}>
          {(element) => <AlbumsList albums={element.albums} name={element.artist.name} />}
        </For>
      </Loading>
    </Errored>
  );
};

type AlbumsListProps = {
  name: string;
  albums: SimplifiedAlbum[];
};

const AlbumsList: Component<AlbumsListProps> = (props) => {
  return (
    <div class="flex flex-col gap-2">
      <span class="text-lg font-semibold">{props.name}</span>
      <ul class="flex gap-2 max-w-full overflow-auto">
        <For each={props.albums}>{(album) => <AlbumsListItem album={album} />}</For>
      </ul>
    </div>
  );
};

type AlbumsListItemProps = {
  album: SimplifiedAlbum;
};

const AlbumsListItem: Component<AlbumsListItemProps> = (props) => {
  return (
    <li class="h-auto min-w-64">
      <Card>
        <AlbumImage images={props.album.images} size={300} alt={props.album.name} />
        <CardBody>
          <AlbumInformationSection album={props.album} />
          <CardActions>
            <StartAlbumPlaybackButton album={props.album} />
            <InsertTaskDialog album={props.album} />
          </CardActions>
        </CardBody>
      </Card>
    </li>
  );
};

const SkeletonList: Component = () => {
  return (
    <div class="flex flex-col gap-2">
      <Skeleton class="h-7" />
      <ul class="flex gap-2 max-w-full overflow-auto">
        <Repeat count={4}>{() => <SkeletonListItem />}</Repeat>
      </ul>
    </div>
  );
};

const SkeletonListItem: Component = () => {
  return (
    <li class="h-auto min-w-64">
      <Card>
        <Skeleton class="h-64" />
        <CardBody>
          <Skeleton class="h-7" />
          <Skeleton class="h-5" />
          <Skeleton class="h-5" />
          <CardActions>
            <Skeleton class="h-8 w-19" />
            <Skeleton class="h-8 w-19" />
          </CardActions>
        </CardBody>
      </Card>
    </li>
  );
};
