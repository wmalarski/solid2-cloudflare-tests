import { readFile, writeFile, access, constants } from "node:fs/promises";

process.loadEnvFile();

const QUOTA_EXCEEDED = "QUOTA_EXCEEDED";

const assertNoQuotaError = (json: unknown) => {
  const error = (json as { error?: { status?: number; message?: string; reason?: string } })?.error;

  if (error?.reason === QUOTA_EXCEEDED) {
    throw new Error(
      `Spotify request failed: ${QUOTA_EXCEEDED}${error.message ? ` (${error.status}: ${error.message})` : ""}`,
    );
  }
};

type TokenResponse = {
  access_token?: string;
};

const fetchToken = async (): Promise<TokenResponse> => {
  const spotifyClientId = process.env.SPOTIFY_CLIENT_ID;
  const spotifyClientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  const tokenValue = spotifyClientId + ":" + spotifyClientSecret;
  const token = Buffer.from(tokenValue).toString("base64");
  const url = "https://accounts.spotify.com/api/token";

  const searchParams = new URLSearchParams({ grant_type: "client_credentials" });

  const response = await fetch(url, {
    body: searchParams,
    method: "POST",
    headers: {
      Authorization: "Basic " + token,
      "Content-Type": "application/x-www-form-urlencoded",
    },
  });

  const json: unknown = await response.json();

  assertNoQuotaError(json);

  return json as TokenResponse;
};
const fetchAlbum = async (title: string, accessToken: string) => {
  const params = new URLSearchParams({ q: title, type: "album", limit: "10" });
  const url = `https://api.spotify.com/v1/search?${params}`;
  const headers = new Headers();
  headers.set("Authorization", `Bearer ${accessToken}`);
  const response = await fetch(url, { headers });
  const json = await response.json();
  assertNoQuotaError(json);
  return json;
};

const wait = (time: number) => {
  return new Promise<void>((resolve) => setTimeout(resolve, time));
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
  const { access_token: accessToken } = await fetchToken();

  if (!accessToken) {
    throw new Error("Spotify token response did not include an access_token");
  }

  const file = await readFile("src/scripts/data.json", { encoding: "utf8" });
  const data = JSON.parse(file);

  for await (const element of data) {
    const filepath = `src/scripts/data/${element.id}.json`;
    const exists = await checkFile(filepath);

    if (!exists) {
      const result = await fetchAlbum(element.title, accessToken);
      await writeFile(filepath, JSON.stringify(result));
      await wait(500);
      console.log(filepath, result);
    }
  }
};

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
