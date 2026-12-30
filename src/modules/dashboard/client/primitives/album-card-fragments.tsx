import type { Image, SimplifiedAlbum } from "@spotify/web-api-ts-sdk";
import { createMemo, Show, type Component } from "solid-js";
import { formatArtistsNames, formatDate } from "~/integrations/i18n/formatters";
import { m } from "~/paraglide/messages.js";
import { CardDescription, CardTitle } from "~/ui/card/card";
import { InfoRowContainer, InfoRowItem } from "~/ui/info-row/info-row";

const HTTP_URL = /^https?:\/\//;

type AlbumImageProps = {
  images: Image[];
  size: 64 | 300 | 640;
  containerSize?: number;
  alt: string;
  sizes?: string;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
};

export const AlbumImage: Component<AlbumImageProps> = (props) => {
  const source = createMemo(
    () => {
      return props.images.find((image) => image.height === props.size);
    },
    { name: "albumImage.source" },
  );

  const sourceSet = createMemo(
    () =>
      props.images
        // Comma separators in data: URLs break srcset candidate parsing.
        .filter((image) => HTTP_URL.test(image.url) && image.width > 0)
        .toSorted((a, b) => a.width - b.width)
        .map((image) => `${image.url} ${image.width}w`)
        .join(", "),
    { name: "albumImage.sourceSet" },
  );

  const renderedSize = () => props.containerSize ?? props.size;

  return (
    <Show when={source()}>
      {(selectedImage) => (
        <figure class="aspect-square max-w-full shrink-0" style={{ width: `${renderedSize()}px` }}>
          <img
            src={selectedImage().url}
            srcset={sourceSet() || undefined}
            sizes={props.sizes ?? `${renderedSize()}px`}
            alt={props.alt}
            width={props.containerSize ?? selectedImage().width}
            height={props.containerSize ?? selectedImage().height}
            loading={props.loading ?? "lazy"}
            decoding="async"
            fetchpriority={props.fetchPriority}
          />
        </figure>
      )}
    </Show>
  );
};

type AlbumInformationSectionProps = {
  album: SimplifiedAlbum;
};

export const AlbumInformationSection: Component<AlbumInformationSectionProps> = (props) => {
  return (
    <div class="flex flex-col gap-2">
      <CardTitle class="truncate" component="span">
        {props.album.name}
      </CardTitle>
      <CardDescription>{formatArtistsNames(props.album.artists)}</CardDescription>
      <InfoRowContainer>
        <InfoRowItem
          name={m.task_release_date()}
          value={props.album.release_date ? formatDate(props.album.release_date) : undefined}
        />
      </InfoRowContainer>
    </div>
  );
};
