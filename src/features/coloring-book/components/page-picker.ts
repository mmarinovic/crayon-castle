import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { AppConfig } from "../../../config.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { button, ui } from "../../../styles/ui.ts"
import { ColoringBookMessage } from "../coloring-book-message.ts"
import type { BookPicture, Shelf } from "../book-sources.ts"
import type { PageKey } from "../../../domain/ids.ts"

const ShelfBar = (h: Html.H<ColoringBookMessage>, shelves: ReadonlyArray<Shelf>, current: string, text: Text) =>
  h.div
    .class("flex gap-2.5 overflow-x-auto pb-2 -mx-1 px-1", ui.hideScrollbar)
    .attrs({ role: "group", "aria-label": text.strings.games["coloring-book"].shelves })
    .children(
      shelves.map((shelf) =>
        h.button
          .key(shelf.id)
          .class(
            button("plain", "gap-2"),
            "flex-none min-h-14 pl-1.5 pr-3.5 whitespace-nowrap",
            shelf.id === current ? "bg-sun" : "bg-card"
          )
          .attrs({ type: "button", "aria-pressed": String(shelf.id === current) })
          .on("click", ColoringBookMessage.PickedShelf({ shelf: shelf.id }))
          .children(
            shelf.icon !== null
              ? h.span.class("grid place-items-center size-11 rounded-[10px] bg-snow").children(Icon(h, shelf.icon))
              : shelf.image !== null &&
                  h.img
                    .class("size-11 rounded-[10px] bg-white border-2 border-ink")
                    .attrs({ src: shelf.image, alt: "", loading: "lazy", decoding: "async" }),
            shelf.label
          )
      )
    )

const PictureCard = (
  h: Html.H<ColoringBookMessage>,
  picture: BookPicture,
  position: number,
  full: boolean,
  text: Text
) => {
  const strings = text.strings.games["coloring-book"]
  const chosen = position >= 0
  return h.button
    .key(picture.key)
    .class(
      ui.card,
      "bg-card p-2 narrow:p-1.5",
      chosen && "bg-sun outline-4 outline-offset-2 outline-ink",
      !chosen && full && "opacity-50"
    )
    .attrs({
      type: "button",
      "aria-pressed": String(chosen),
      "aria-label": fill(chosen ? strings.removeFromBook : strings.addPage, { name: picture.name })
    })
    .on("click", ColoringBookMessage.ToggledPage({ key: picture.key }))
    .children(
      h.div
        .class(ui.thumb)
        .children(
          h.img.class(ui.thumbLayer).attrs({ src: picture.image, alt: "", loading: "lazy", decoding: "async" })
        ),
      h.span.class("px-1 font-display text-[1rem] leading-[1.1] truncate").children(picture.name),
      chosen &&
        h.span
          .class(
            "absolute -top-2 -right-2 grid place-items-center size-10 border-3 border-ink rounded-full bg-pink text-white font-display text-[1.2rem] shadow-hard-2"
          )
          .attr("aria-hidden", "true")
          .children(String(position + 1))
    )
}

const ChosenPage = (h: Html.H<ColoringBookMessage>, picture: BookPicture, index: number, count: number, text: Text) => {
  const strings = text.strings.games["coloring-book"]
  const number = index + 1
  const control = (message: ColoringBookMessage, label: string, disabled: boolean) =>
    h.button
      .class(button("plain", "gap-0"), "grid place-items-center size-12 p-0 rounded-xl disabled:opacity-30")
      .attrs({ type: "button", "aria-label": label, title: label })
      .disabled(disabled)
      .on("click", message)
  return h.li
    .key(picture.key)
    .class("flex-none flex flex-col items-center gap-1.5 p-1.5 border-3 border-ink rounded-2xl bg-card")
    .children(
      h.div
        .class("relative size-[72px] rounded-[10px] overflow-hidden bg-white border-2 border-line")
        .children(
          h.img.class("size-full object-contain").attrs({ src: picture.image, alt: picture.name, decoding: "async" }),
          h.span
            .class(
              "absolute top-0.5 left-0.5 grid place-items-center size-6 rounded-full bg-ink text-white text-[0.8rem]"
            )
            .children(String(number))
        ),
      h.div
        .class("flex gap-1")
        .children(
          control(
            ColoringBookMessage.ClickedMovePage({ key: picture.key, offset: -1 }),
            fill(strings.moveLeft, { number }),
            index === 0
          ).children(Icon(h, "back")),
          control(
            ColoringBookMessage.ClickedRemovePage({ key: picture.key }),
            fill(strings.removePage, { number }),
            false
          ).children(Icon(h, "close")),
          control(
            ColoringBookMessage.ClickedMovePage({ key: picture.key, offset: 1 }),
            fill(strings.moveRight, { number }),
            index === count - 1
          ).children(Icon(h, "back", "flex-none size-[22px] rotate-180"))
        )
    )
}

export interface PagePickerOptions {
  readonly shelves: ReadonlyArray<Shelf>
  readonly shelf: string
  readonly pictures: ReadonlyArray<BookPicture>
  readonly chosen: ReadonlyArray<BookPicture>
  readonly pageKeys: ReadonlyArray<PageKey>
}

export const PagePicker = (h: Html.H<ColoringBookMessage>, options: PagePickerOptions, text: Text) => {
  const strings = text.strings.games["coloring-book"]
  const { minPages, maxPages } = AppConfig.coloringBook
  const count = options.pageKeys.length
  const full = count >= maxPages
  const ready = count >= minPages
  const hint = full ? strings.bookFull : ready ? "" : fill(strings.needMore, { min: minPages })
  return h.div.class("flex flex-col gap-4").children(
    ShelfBar(h, options.shelves, options.shelf, text),
    options.pictures.length === 0
      ? h.p.class(ui.empty).children(strings.emptyShelf)
      : h.div
          .class("grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4 narrow:grid-cols-3 narrow:gap-2.5")
          .children(
            options.pictures.map((picture) =>
              PictureCard(h, picture, options.pageKeys.indexOf(picture.key), full, text)
            )
          ),
    h.section
      .class(
        "sticky bottom-0 z-3 flex flex-col gap-2 -mx-2 px-3 pt-3 pb-[max(12px,env(safe-area-inset-bottom,0px))] border-3 border-ink rounded-t-4xl bg-butter shadow-hard"
      )
      .attr("aria-label", strings.chosenPages)
      .children(
        h.div.class("flex items-center gap-3 compact:gap-2").children(
          Icon(h, "book"),
          h.h2.class("m-0 font-display text-[1.25rem] compact:sr-only").children(strings.chosenPages),
          h.span
            .class("px-3 py-0.5 border-2 border-ink rounded-full bg-card text-[0.95rem]")
            .attr("role", "status")
            .children(plural(text, strings.pagesChosen, count, { max: maxPages })),
          hint.length > 0 && h.span.class("text-muted text-[0.95rem] narrow:hidden").children(hint),
          h.button
            .class(button(ready ? "done" : "plain", "gap-2"), "ml-auto min-h-14 px-5 text-[1.1rem] disabled:opacity-40")
            .attr("type", "button")
            .disabled(!ready)
            .on("click", ColoringBookMessage.ClickedStep({ step: "cover" }))
            .children(strings.next, Icon(h, "back", "flex-none size-[22px] rotate-180"))
        ),
        hint.length > 0 && h.p.class("hidden narrow:block m-0 text-muted text-[0.9rem]").children(hint),
        options.chosen.length === 0
          ? h.p.class("m-0 py-2 text-center text-muted").children(strings.emptyChosen)
          : h.ol
              .class("flex gap-2 overflow-x-auto m-0 p-0 pb-1 list-none", ui.hideScrollbar)
              .children(
                options.chosen.map((picture, index) => ChosenPage(h, picture, index, options.chosen.length, text))
              )
      )
  )
}
