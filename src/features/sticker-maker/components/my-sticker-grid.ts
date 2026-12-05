import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { Text } from "../../../i18n/text.ts"
import type { MySticker } from "../../../services/my-sticker-store.ts"
import { button } from "../../../styles/ui.ts"
import { StickerMakerMessage } from "../sticker-maker-message.ts"
import { checker } from "./sticker-pad-canvas.ts"

export interface MyStickerGridOptions {
  readonly stickers: ReadonlyArray<MySticker>
  readonly deleting: string | null
}

const EmptyBox = (h: Html.H<StickerMakerMessage>, text: Text) =>
  h.div
    .class(
      "flex flex-col items-center justify-center gap-4 flex-1 min-h-0 p-6 border-3 border-dashed border-ink rounded-4xl bg-card text-center"
    )
    .children(
      h.div
        .class("grid place-items-center size-28 border-3 border-ink rounded-full bg-sun shadow-hard-5")
        .children(Icon(h, "sticker", "size-14")),
      h.p.class("m-0 font-display text-[1.4rem] text-balance").children(text.strings.games["sticker-maker"].empty),
      h.button
        .class(button("primary", "gap-2"), "min-h-14 px-6 font-display text-[1.2rem]")
        .attr("type", "button")
        .on("click", StickerMakerMessage.PickedView({ view: "make" }))
        .children(Icon(h, "brush"), text.strings.games["sticker-maker"].make)
    )

export const MyStickerGrid = (h: Html.H<StickerMakerMessage>, options: MyStickerGridOptions, text: Text) => {
  const strings = text.strings.games["sticker-maker"]
  return options.stickers.length === 0
    ? EmptyBox(h, text)
    : h.ul
        .class(
          "grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-5 m-0 p-1 list-none narrow:grid-cols-2 narrow:gap-3"
        )
        .children(
          h.li
            .key("make-new")
            .class("aspect-square")
            .children(
              h.button
                .class(
                  "flex flex-col items-center justify-center gap-2 size-full border-3 border-dashed border-ink rounded-4xl bg-cream font-display text-[1.1rem] transition-transform duration-150 hover:-rotate-1 active:scale-95 motion-reduce:transition-none"
                )
                .attr("type", "button")
                .on("click", StickerMakerMessage.PickedView({ view: "make" }))
                .children(
                  h.span
                    .class("grid place-items-center size-16 border-3 border-ink rounded-full bg-sun shadow-hard-3")
                    .children(Icon(h, "plus", "size-8")),
                  strings.make
                )
            ),
          options.stickers.map((sticker) => {
            const deleting = options.deleting === sticker.id
            return h.li
              .key(sticker.id)
              .class(
                "relative aspect-square border-3 border-ink rounded-4xl shadow-hard-5 overflow-hidden motion-safe:animate-swirl",
                checker
              )
              .children(
                h.img.class("block size-full p-2").attrs({ src: sticker.image, alt: strings.mySticker }),
                h.button
                  .class(
                    button(deleting ? "warn" : "plain", "gap-1.5"),
                    "absolute right-2 bottom-2 min-h-12 min-w-12 justify-center",
                    deleting && "outline-4 outline-offset-2 outline-sun"
                  )
                  .attrs({
                    type: "button",
                    "aria-label": deleting ? strings.confirmDelete : strings.deleteSticker,
                    title: deleting ? strings.confirmDelete : strings.deleteSticker
                  })
                  .on("click", StickerMakerMessage.ClickedDelete({ id: sticker.id }))
                  .children(Icon(h, deleting ? "check" : "trash"))
              )
          })
        )
}
