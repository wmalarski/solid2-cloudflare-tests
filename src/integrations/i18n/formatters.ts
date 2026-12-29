import type { SimplifiedArtist } from "@spotify/web-api-ts-sdk";
import { baseLocale } from "~/paraglide/runtime.js";

const dateFormatter = new Intl.DateTimeFormat(baseLocale, {
  dateStyle: "medium",
  hour12: false,
});

const listFormatter = new Intl.ListFormat(baseLocale, {
  style: "long",
  type: "conjunction",
});

export const formatDate = (date: string | Date) => dateFormatter.format(new Date(date));

export const formatArtistsNames = (artists: SimplifiedArtist[]) =>
  listFormatter.format(artists.map((artist) => artist.name));
