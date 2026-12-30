import { access, constants, readFile, writeFile } from "node:fs/promises";

process.loadEnvFile();

const QUOTA_EXCEEDED = "QUOTA_EXCEEDED";
const DEFAULT_REQUEST_DELAY_MS = 1_000;
const MAX_REQUEST_ATTEMPTS = 5;
const MAX_RETRY_DELAY_MS = 60_000;
const TOKEN_EXPIRY_MARGIN_MS = 60_000;

const readRequestDelayMs = (): number => {
  const raw = process.env.SPOTIFY_REQUEST_DELAY_MS;

  if (!raw) {
    return DEFAULT_REQUEST_DELAY_MS;
  }

  const value = Number(raw);

  if (!Number.isFinite(value) || value < 0) {
    throw new Error("SPOTIFY_REQUEST_DELAY_MS must be a non-negative number");
  }

  return value;
};

const REQUEST_DELAY_MS = readRequestDelayMs();

type SpotifyErrorBody = {
  error?: string | { status?: number; message?: string; reason?: string };
  error_description?: string;
};

type TokenResponse = {
  access_token?: string;
  expires_in?: number;
};

type AccessToken = {
  expiresAt: number;
  value: string;
};

class SpotifyRequestError extends Error {
  readonly reason?: string;
  readonly retryAfterSeconds?: number;
  readonly status: number;

  constructor(
    message: string,
    status: number,
    options: { cause?: unknown; reason?: string; retryAfterSeconds?: number } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = "SpotifyRequestError";
    this.status = status;
    this.reason = options.reason;
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

const wait = (time: number) => {
  return new Promise<void>((resolve) => setTimeout(resolve, time));
};

let lastRequestAt = 0;

const throttle = async () => {
  const elapsed = Date.now() - lastRequestAt;

  if (elapsed < REQUEST_DELAY_MS) {
    await wait(REQUEST_DELAY_MS - elapsed);
  }

  lastRequestAt = Date.now();
};

const parseJson = (text: string): unknown => {
  if (!text) {
    return undefined;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
};

const parseRetryAfterSeconds = (response: Response): number | undefined => {
  const value = response.headers.get("retry-after");

  if (!value) {
    return undefined;
  }

  const seconds = Number(value);

  if (Number.isFinite(seconds)) {
    return Math.max(0, seconds);
  }

  const date = Date.parse(value);

  return Number.isNaN(date) ? undefined : Math.max(0, Math.ceil((date - Date.now()) / 1_000));
};

const toRequestError = (response: Response, body: unknown): SpotifyRequestError => {
  const parsed = (body ?? {}) as SpotifyErrorBody;
  const nested =
    typeof parsed.error === "object" && parsed.error !== null ? parsed.error : undefined;
  const candidates = [
    nested?.message,
    typeof parsed.error === "string" ? parsed.error : undefined,
    parsed.error_description,
    response.statusText,
  ];
  const message =
    candidates.find((value): value is string => Boolean(value)) ?? "Spotify request failed";

  return new SpotifyRequestError(message, response.status, {
    reason: nested?.reason,
    retryAfterSeconds: response.status === 429 ? parseRetryAfterSeconds(response) : undefined,
  });
};

const fetchToken = async (): Promise<AccessToken> => {
  const spotifyClientId = process.env.SPOTIFY_CLIENT_ID;
  const spotifyClientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  const tokenValue = spotifyClientId + ":" + spotifyClientSecret;
  const token = Buffer.from(tokenValue).toString("base64");
  const url = "https://accounts.spotify.com/api/token";

  const searchParams = new URLSearchParams({ grant_type: "client_credentials" });

  await throttle();

  const response = await fetch(url, {
    body: searchParams,
    method: "POST",
    headers: {
      Authorization: "Basic " + token,
      "Content-Type": "application/x-www-form-urlencoded",
    },
  });

  const json = parseJson(await response.text());

  if (!response.ok) {
    throw toRequestError(response, json);
  }

  const tokenResponse = json as TokenResponse | undefined;

  if (!tokenResponse?.access_token) {
    throw new SpotifyRequestError(
      "Spotify token response did not include an access_token",
      response.status,
    );
  }

  const expiresInSeconds = tokenResponse.expires_in ?? 3_600;

  return {
    expiresAt: Date.now() + Math.max(0, expiresInSeconds * 1_000 - TOKEN_EXPIRY_MARGIN_MS),
    value: tokenResponse.access_token,
  };
};

let cachedToken: AccessToken | undefined;

const getAccessToken = async (forceRefresh = false): Promise<string> => {
  if (forceRefresh || !cachedToken || Date.now() >= cachedToken.expiresAt) {
    cachedToken = await fetchToken();
  }

  return cachedToken.value;
};

const fetchAlbum = async (title: string, accessToken: string): Promise<unknown> => {
  const params = new URLSearchParams({ q: title, type: "album", limit: "1" });
  const url = `https://api.spotify.com/v1/search?${params}`;
  const headers = new Headers();
  headers.set("Authorization", `Bearer ${accessToken}`);

  await throttle();

  const response = await fetch(url, { headers });
  const json = parseJson(await response.text());

  if (!response.ok) {
    throw toRequestError(response, json);
  }

  if (json === undefined) {
    throw new SpotifyRequestError("Spotify returned an invalid response", response.status);
  }

  return json;
};

const isRetryableError = (error: unknown): error is SpotifyRequestError => {
  if (!(error instanceof SpotifyRequestError)) {
    // Network failures (DNS, connection reset, etc.) are worth retrying.
    return true;
  }

  if (error.reason === QUOTA_EXCEEDED) {
    return false;
  }

  return error.status === 429 || (error.status >= 500 && error.status !== 501);
};

const fetchAlbumWithRetry = async (title: string) => {
  let lastError: unknown;
  let refreshedToken = false;

  for (let attempt = 1; attempt <= MAX_REQUEST_ATTEMPTS; attempt += 1) {
    try {
      return await fetchAlbum(title, await getAccessToken());
    } catch (error) {
      lastError = error;

      if (error instanceof SpotifyRequestError && error.reason === QUOTA_EXCEEDED) {
        throw error;
      }

      if (error instanceof SpotifyRequestError && error.status === 401 && !refreshedToken) {
        refreshedToken = true;
        await getAccessToken(true);
        continue;
      }

      if (!isRetryableError(error) || attempt >= MAX_REQUEST_ATTEMPTS) {
        break;
      }

      const retryAfterMs =
        error instanceof SpotifyRequestError && error.retryAfterSeconds !== undefined
          ? error.retryAfterSeconds * 1_000
          : 500 * 2 ** (attempt - 1);
      const delayMs = Math.min(retryAfterMs, MAX_RETRY_DELAY_MS);

      console.warn(`${title}: retrying in ${delayMs} ms (${String(error)})`);
      await wait(delayMs);
    }
  }

  throw lastError;
};

const checkFile = async (filepath: string) => {
  try {
    await access(filepath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
};

const main = async () => {
  const file = await readFile("src/scripts/data.json", { encoding: "utf8" });
  const data = JSON.parse(file);

  for await (const element of data) {
    const filepath = `src/scripts/data/${element.id}.json`;
    const exists = await checkFile(filepath);

    if (!exists) {
      const result = await fetchAlbumWithRetry(element.title);
      await writeFile(filepath, JSON.stringify(result));
      console.log(filepath, result);
    }
  }
};

void main().catch((error: unknown) => {
  if (error instanceof SpotifyRequestError && error.reason === QUOTA_EXCEEDED) {
    const resetInfo =
      error.retryAfterSeconds !== undefined
        ? `Retry after ${error.retryAfterSeconds}s (${new Date(Date.now() + error.retryAfterSeconds * 1_000).toISOString()}).`
        : "Wait until the quota resets before retrying.";

    console.error(`Spotify request failed: ${QUOTA_EXCEEDED} (${error.status}: ${error.message})`);
    console.error(
      `${resetInfo} Progress is saved; re-run \`node src/scripts/fetching.ts\` once the quota resets.`,
    );
    process.exitCode = 1;
    return;
  }

  console.error(error);
  process.exitCode = 1;
});
