import * as v from "valibot";

/** Spotify's `/albums?ids=` and `/artists?ids=` endpoints accept at most 20 IDs. */
export const MAX_SPOTIFY_IDS = 20;

// Valibot schema factories are pure, so client bundles can drop unused schemas.

export const spotifyIdSchema = /* @__PURE__ */ v.pipe(
  /* @__PURE__ */ v.string(),
  /* @__PURE__ */ v.regex(/^[A-Za-z0-9]{22}$/, "Expected a 22-character Spotify ID"),
);

/** Validates the comma-separated `?albumIds=` / `?artistIds=` query format. */
export const spotifyIdsQuerySchema = /* @__PURE__ */ v.pipe(
  /* @__PURE__ */ v.string(),
  /* @__PURE__ */ v.transform((value) =>
    value
      .split(",")
      .map((id) => id.trim())
      .filter((id) => id.length > 0),
  ),
  /* @__PURE__ */ v.array(spotifyIdSchema),
  /* @__PURE__ */ v.minLength(1, "At least one Spotify ID is required"),
  /* @__PURE__ */ v.maxLength(
    MAX_SPOTIFY_IDS,
    `At most ${MAX_SPOTIFY_IDS} Spotify IDs are allowed`,
  ),
  /* @__PURE__ */ v.transform((ids) => [...new Set(ids)]),
);

/** `context_uri` accepted by Spotify's player endpoints. */
export const spotifyContextUriSchema = /* @__PURE__ */ v.pipe(
  /* @__PURE__ */ v.string(),
  /* @__PURE__ */ v.regex(
    /^spotify:(album|artist|playlist|track):[A-Za-z0-9]{22}$/,
    "Expected a Spotify URI",
  ),
);
