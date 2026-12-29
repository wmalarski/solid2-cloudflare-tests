import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { AccessTokens } from "~/integrations/better-auth/init";
import { getSpotifyArtistDetails } from "./fetch";

const accessTokens = { accessToken: "test-token" } as unknown as AccessTokens;
const artistId = "aaaaaaaaaaaaaaaaaaaaaa";
const relatedArtistId = "bbbbbbbbbbbbbbbbbbbbbb";

const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
    status: 200,
  });

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("getSpotifyArtistDetails", () => {
  it("fetches primary artist albums and related artist albums in one aggregate result", async () => {
    const requestedUrls: string[] = [];

    vi.stubGlobal("fetch", async (input: string | URL) => {
      const url = new URL(String(input));
      requestedUrls.push(url.pathname);

      if (url.pathname.endsWith("/related-artists")) {
        return jsonResponse({
          artists: [{ id: relatedArtistId, name: "Related" }],
        });
      }

      if (url.pathname.includes(relatedArtistId)) {
        return jsonResponse({
          items: [{ id: "related-album", name: "Related Album" }],
        });
      }

      return jsonResponse({
        items: [{ id: "artist-album", name: "Artist Album" }],
      });
    });

    const result = await getSpotifyArtistDetails({
      accessTokens,
      artistIds: [artistId],
    });

    expect(result).toEqual({
      artists: [
        {
          albums: [{ id: "artist-album", name: "Artist Album" }],
          artistId,
        },
      ],
      related: [
        {
          albums: [{ id: "related-album", name: "Related Album" }],
          artist: { id: relatedArtistId, name: "Related" },
        },
      ],
    });
    expect(requestedUrls.toSorted()).toEqual(
      [
        `/v1/artists/${artistId}/albums`,
        `/v1/artists/${artistId}/related-artists`,
        `/v1/artists/${relatedArtistId}/albums`,
      ].toSorted(),
    );
  });
});
