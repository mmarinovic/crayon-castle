import type { Html } from "@effect/ui/html"
import type { Artwork, StartedArtwork } from "../../../domain/artwork.ts"
import type { Picture } from "../../../domain/picture.ts"
import { Icon } from "../../../components/icon.ts"
import { ui } from "../../../styles/ui.ts"
import { LibraryMessage } from "../library-message.ts"
import type { ImportStatus } from "../library-message.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { pictureName } from "../../../i18n/content.ts"

export const Thumbnail = (h: Html.H<LibraryMessage>, picture: Picture, artwork: Artwork | undefined) =>
  h.div
    .class(ui.thumb)
    .children(
      artwork?.paint && h.img.class(ui.thumbLayer).attrs({ src: artwork.paint, alt: "" }),
      h.img
        .class(ui.thumbLayer, "mix-blend-multiply")
        .attrs({ src: picture.art, alt: "", loading: "lazy", decoding: "async" }),
      artwork?.ink && h.img.class(ui.thumbLayer).attrs({ src: artwork.ink, alt: "" }),
      artwork?.stickers && h.img.class(ui.thumbLayer).attrs({ src: artwork.stickers, alt: "" })
    )

const MakeYourOwnCard = (h: Html.H<LibraryMessage>, status: ImportStatus, text: Text) =>
  h.label
    .key("make-your-own")
    .class(
      ui.card,
      "cursor-pointer bg-cream focus-within:outline-3 focus-within:outline-sky focus-within:outline-offset-3"
    )
    .children(
      h.div
        .class(ui.thumb, "grid place-items-center border-3 border-dashed border-ink bg-[#fffdf6]")
        .children(Icon(h, status === "working" ? "sparkle" : "plus", "flex-none size-12")),
      h.span.class(ui.cardName).children(text.strings.ui.makeYourOwn),
      h.span
        .class(ui.cardDate, "narrow:hidden")
        .attr("role", status === "failed" ? "alert" : "status")
        .children(
          status === "working"
            ? text.strings.ui.importing
            : status === "failed"
              ? text.strings.ui.importFailed
              : text.strings.ui.makeYourOwnHint
        ),
      h.input
        .attrs({ type: "file", accept: "image/*", "aria-label": text.strings.ui.makeYourOwnHint })
        .class("sr-only")
        .value("")
        .disabled(status === "working")
        .on("change", ({ files }) => LibraryMessage.ChoseImportFiles({ files }))
    )

export interface PictureGridOptions {
  readonly pictures: ReadonlyArray<Picture>
  readonly started: StartedArtwork
  readonly emptyText: string
  readonly importStatus: ImportStatus | null
}

export const PictureGrid = (h: Html.H<LibraryMessage>, options: PictureGridOptions, text: Text) =>
  options.pictures.length === 0 && options.importStatus === null
    ? options.emptyText.length > 0 && h.p.class(ui.empty).children(options.emptyText)
    : h.div.class(ui.grid).children(
        options.importStatus !== null && MakeYourOwnCard(h, options.importStatus, text),
        options.pictures.map((picture) => {
          const artwork = options.started[picture.id]
          return h.button
            .key(picture.id)
            .class(ui.card, "bg-card")
            .attr("type", "button")
            .attr("aria-label", fill(text.strings.ui.colorPicture, { name: pictureName(picture, text.language) }))
            .on("click", LibraryMessage.ClickedPicture({ pictureId: picture.id }))
            .children(
              Thumbnail(h, picture, artwork),
              h.span.class(ui.cardName).children(pictureName(picture, text.language)),
              artwork !== undefined &&
                h.span
                  .class(
                    "absolute top-1 right-1 px-2.5 py-0.5 border-2 border-ink rounded-full bg-pink text-white text-[0.75rem] tracking-[0.04em] uppercase"
                  )
                  .children(text.strings.ui.keepGoing)
            )
        })
      )
