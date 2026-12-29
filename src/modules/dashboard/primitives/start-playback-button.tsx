import type { ComponentProps } from "@solidjs/web";
import {
  action,
  affects,
  createMemo,
  createSignal,
  Errored,
  isPending,
  Loading,
  refresh,
  Show,
  type Component,
} from "solid-js";
import { parseResponse } from "hono/client";
import { useHonoClientContext } from "~/integrations/hono-client/hono-client-context";
import { useI18n } from "~/integrations/i18n";
import { Button } from "~/ui/button/button";
import { FormError } from "~/ui/form-error/form-error";
import { Skeleton } from "~/ui/skeleton/skeleton";
import { parseFormException, type FormIssues } from "~/ui/utils/forms";
import { useCurrentlyPlayingContext } from "../data-contexts/currently-playing-context";
import type { TaskResourceItem } from "../data-contexts/tasks-context";
import type { SimplifiedAlbum } from "@spotify/web-api-ts-sdk";
import { PlayIcon } from "~/ui/icons/play-icon";

type StartTaskPlaybackButtonProps = {
  task: TaskResourceItem;
};

export const StartTaskPlaybackButton: Component<StartTaskPlaybackButtonProps> = (props) => {
  return (
    <Show when={props.task.spotifyUri.startsWith("spotify:")}>
      <StartPlaybackButton contextUri={props.task.spotifyUri} />
    </Show>
  );
};

type StartAlbumPlaybackButtonProps = {
  album: SimplifiedAlbum;
};

export const StartAlbumPlaybackButton: Component<StartAlbumPlaybackButtonProps> = (props) => {
  return <StartPlaybackButton contextUri={props.album.uri} />;
};

type StartPlaybackButtonProps = {
  contextUri: string;
};

const StartPlaybackButton: Component<StartPlaybackButtonProps> = (props) => {
  const { t } = useI18n();

  return (
    <Errored
      fallback={(_error, reset) => (
        <Button onClick={reset} size="sm" color="primary" variant="outline">
          <PlayIcon class="size-4" />
          {t("task.play")}
        </Button>
      )}
    >
      <Loading fallback={<Skeleton class="h-8 w-19" />}>
        <PlaybackButton contextUri={props.contextUri} />
      </Loading>
    </Errored>
  );
};

const PlaybackButton: Component<StartPlaybackButtonProps> = (props) => {
  const { t } = useI18n();

  const honoClient = useHonoClientContext();
  const currentlyPlayingContext = useCurrentlyPlayingContext();

  const [issues, setIssues] = createSignal<FormIssues>();

  const onSubmit: ComponentProps<"form">["onSubmit"] = action(function* (event) {
    event.preventDefault();
    setIssues(undefined);

    affects(currentlyPlayingContext);

    try {
      yield parseResponse(
        honoClient.api.player["start-resume"].$put({
          json: { contextUri: props.contextUri },
        }),
      );

      yield refresh(currentlyPlayingContext);
    } catch (error) {
      setIssues(parseFormException(error));
    }
  });

  const isLoading = createMemo(() => isPending(currentlyPlayingContext), {
    name: "startPlaybackButton.isLoading",
  });

  return (
    <form class="flex flex-col gap-2" onSubmit={onSubmit}>
      <Button size="sm" color="primary" isLoading={isLoading()} disabled={isLoading()}>
        <PlayIcon class="size-4" />
        {t("task.play")}
      </Button>
      <FormError message={issues()?.error} />
    </form>
  );
};
