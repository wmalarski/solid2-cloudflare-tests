import {
  createContext,
  onSettled,
  refresh,
  useContext,
  type Component,
  type ParentProps,
} from "solid-js";
import { useHonoClientContext } from "~/integrations/hono-client/hono-client-context";
import { createRequestResource } from "~/utils/request-resource";
import { fetchCurrentlyPlaying } from "../api";

const createCurrentlyPlayingContext = () => {
  const honoClient = useHonoClientContext();

  const currentlyPlaying = createRequestResource(
    (signal) => fetchCurrentlyPlaying(honoClient, signal),
    { name: "currentlyPlaying.resource" },
  );

  let refreshing = false;

  const refreshCurrentlyPlaying = () => {
    if (refreshing) {
      return;
    }

    refreshing = true;
    void refresh(currentlyPlaying)
      .catch(() => {
        // The resource surfaces the error to its own boundary.
      })
      .finally(() => {
        refreshing = false;
      });
  };

  onSettled(() => {
    let focusLost = false;

    const onBlur = () => {
      focusLost = true;
    };

    const onFocus = () => {
      if (focusLost && document.visibilityState === "visible") {
        focusLost = false;
        refreshCurrentlyPlaying();
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        focusLost = false;
        refreshCurrentlyPlaying();
      }
    };

    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  });

  return currentlyPlaying;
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
