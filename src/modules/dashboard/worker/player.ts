import { sValidator } from "@hono/standard-validator";
import { accessTokenMiddleware, authorizedMiddleware } from "~/integrations/better-auth/middleware";
import {
  getSpotifyCurrentlyPlayingTrack,
  startResumeCurrentPlayer,
} from "~/integrations/spotify/fetch";
import { factory } from "~/worker/factory";
import { startResumeSchema } from "../contract";
import { spotifyPlayerRateLimit } from "./rate-limit";

export const playerRoute = factory
  .createApp()
  .use(authorizedMiddleware, accessTokenMiddleware, spotifyPlayerRateLimit)
  .get("/currently-playing", async (context) => {
    const accessTokens = context.get("accessTokens");
    const response = await getSpotifyCurrentlyPlayingTrack({ accessTokens });
    return context.json(response);
  })
  .put("/start-resume", sValidator("json", startResumeSchema), async (context) => {
    const accessTokens = context.get("accessTokens");
    const json = context.req.valid("json");
    await startResumeCurrentPlayer({ accessTokens, contextUri: json.contextUri });
    return context.json({});
  });
