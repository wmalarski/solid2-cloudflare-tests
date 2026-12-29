import {
  createContext,
  createMemo,
  onCleanup,
  useContext,
  type Component,
  type ParentProps,
} from "solid-js";
import { useHonoClientContext } from "~/integrations/hono-client/hono-client-context";
import { parseResponse } from "hono/client";

const createCurrentlyPlayingContext = () => {
  const honoClient = useHonoClientContext();

  return createMemo(
    () => {
      const controller = new AbortController();
      onCleanup(() => controller.abort());

      return parseResponse(
        honoClient.api.player["currently-playing"].$get(undefined, {
          init: { signal: controller.signal },
        }),
      );
    },
    { name: "currentlyPlaying.resource" },
  );
};

type CurrentlyPlayingContextValue = ReturnType<typeof createCurrentlyPlayingContext>;

const CurrentlyPlayingContext = createContext<CurrentlyPlayingContextValue | null>(null);

export const useCurrentlyPlayingContext = () => {
  const context = useContext(CurrentlyPlayingContext);

  if (!context) {
    throw new Error("CurrentlyPlayingContext not defined");
  }

  return context;
};

export const CurrentlyPlayingContextProvider: Component<ParentProps> = (props) => {
  const value = createCurrentlyPlayingContext();

  return <CurrentlyPlayingContext value={value}>{props.children}</CurrentlyPlayingContext>;
};
