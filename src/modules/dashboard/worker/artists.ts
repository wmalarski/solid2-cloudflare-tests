import { sValidator } from "@hono/standard-validator";
import { accessTokenMiddleware, authorizedMiddleware } from "~/integrations/better-auth/middleware";
import {
  getSpotifyArtist,
  getSpotifyArtistAlbums,
  getSpotifyArtistDetails,
  getSpotifyArtists,
  getSpotifyRelatedAlbums,
  getSpotifyRelatedArtists,
} from "~/integrations/spotify/fetch";
import { factory } from "~/worker/factory";
import { artistIdSchema, artistIdsSchema } from "./contract";
import { spotifyReadRateLimit } from "./rate-limit";

export const artistsRoute = factory
  .createApp()
  .use(authorizedMiddleware, accessTokenMiddleware, spotifyReadRateLimit)
  .get("/", sValidator("query", artistIdsSchema), async (context) => {
    const accessTokens = context.get("accessTokens");
    const artistIds = context.req.valid("query").artistIds;
    const response = await getSpotifyArtists({ artistIds, accessTokens });
    return context.json(response);
  })
  .get("/related", sValidator("query", artistIdsSchema), async (context) => {
    const accessTokens = context.get("accessTokens");
    const artistIds = context.req.valid("query").artistIds;
    const response = await getSpotifyRelatedAlbums({ artistIds, accessTokens });
    return context.json(response);
  })
  .get("/details", sValidator("query", artistIdsSchema), async (context) => {
    const accessTokens = context.get("accessTokens");
    const artistIds = context.req.valid("query").artistIds;
    const response = await getSpotifyArtistDetails({ artistIds, accessTokens });
    return context.json(response);
  })
  .get("/:artistId", sValidator("param", artistIdSchema), async (context) => {
    const accessTokens = context.get("accessTokens");
    const artistId = context.req.valid("param").artistId;
    const response = await getSpotifyArtist({ artistId, accessTokens });
    return context.json(response);
  })
  .get("/:artistId/albums", sValidator("param", artistIdSchema), async (context) => {
    const accessTokens = context.get("accessTokens");
    const artistId = context.req.valid("param").artistId;
    const response = await getSpotifyArtistAlbums({ artistId, accessTokens });
    return context.json(response);
  })
  .get("/:artistId/related", sValidator("param", artistIdSchema), async (context) => {
    const accessTokens = context.get("accessTokens");
    const artistId = context.req.valid("param").artistId;
    const response = await getSpotifyRelatedArtists({ artistId, accessTokens });
    return context.json(response);
  });
