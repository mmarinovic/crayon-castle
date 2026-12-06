import type { Html } from "@effect/ui/html"
import { Input } from "@effect/ui-kit"
import { Icon } from "../../../components/icon.ts"
import { AppConfig } from "../../../config.ts"
import { CoverThemes } from "../../../constants/coloring-book.ts"
import type { PaperSize, Sheet } from "../../../engine/coloring-book.ts"
import { defaultTitle } from "../../../engine/coloring-book.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import type { BookPaper, ColoringBook } from "../../../services/coloring-book-store.ts"
import { button } from "../../../styles/ui.ts"
import { ColoringBookMessage } from "../coloring-book-message.ts"
import type { BookPicture } from "../book-sources.ts"
import { SheetView } from "./sheet-view.ts"

const field = "flex flex-col gap-1.5"
const legend = "m-0 p-0 font-display text-[1.15rem]"
const input =
  "w-full min-h-12 px-4 border-3 border-ink rounded-2xl bg-card text-ink text-[1.05rem] outline-none focus:outline-3 focus:outline-sky"

export interface CoverEditorOptions {
  readonly book: ColoringBook
  readonly pages: ReadonlyArray<BookPicture>
  readonly cover: string | null
  readonly sheet: Sheet | undefined
  readonly paper: PaperSize
}

const PaperButton = (h: Html.H<ColoringBookMessage>, paper: BookPaper, current: BookPaper, label: string) =>
  h.button
    .key(paper)
    .class(button("plain", "gap-2"), "min-h-12 px-4", paper === current && "bg-sun")
    .attrs({ type: "button", "aria-pressed": String(paper === current) })
    .on("click", ColoringBookMessage.PickedPaper({ paper }))
    .children(label)

export const CoverEditor = (h: Html.H<ColoringBookMessage>, options: CoverEditorOptions, text: Text) => {
  const strings = text.strings.games["coloring-book"]
  const { book } = options
  return h.div.class("grid grid-cols-[minmax(0,1fr)_minmax(0,340px)] gap-6 items-start narrow:grid-cols-1").children(
    h.div.class("flex flex-col gap-5 narrow:order-2").children(
      h.label.class(field).children(
        h.span.class(legend).children(strings.nameLabel),
        Input(h, {
          props: { value: book.childName },
          onUpdate: ({ value }) => ColoringBookMessage.UpdatedName({ name: value })
        })
          .class(input)
          .attrs({
            type: "text",
            placeholder: strings.namePlaceholder,
            autocomplete: "off",
            maxlength: String(AppConfig.coloringBook.maxNameLength)
          })
      ),
      h.label.class(field).children(
        h.span.class(legend).children(strings.titleLabel),
        Input(h, {
          props: { value: book.title },
          onUpdate: ({ value }) => ColoringBookMessage.UpdatedTitle({ title: value })
        })
          .class(input)
          .attrs({
            type: "text",
            placeholder: defaultTitle(book.childName, { plain: strings.titlePlain, named: strings.titleNamed }),
            autocomplete: "off",
            maxlength: String(AppConfig.coloringBook.maxTitleLength)
          })
      ),
      h.fieldset.class("flex flex-col gap-2 m-0 p-0 border-0 min-w-0").children(
        h.legend.class(legend).children(strings.coverPicture),
        h.div
          .class("flex gap-2 overflow-x-auto p-1.5 -m-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden")
          .children(
            options.pages.map((page) =>
              h.button
                .key(page.key)
                .class(
                  "flex-none size-20 p-1 border-3 border-ink rounded-2xl bg-white",
                  page.key === options.cover ? "shadow-picked" : "shadow-hard-2"
                )
                .attrs({
                  type: "button",
                  "aria-pressed": String(page.key === options.cover),
                  "aria-label": page.name
                })
                .on("click", ColoringBookMessage.PickedCover({ key: page.key }))
                .children(h.img.class("size-full object-contain").attrs({ src: page.image, alt: "" }))
            )
          )
      ),
      h.fieldset.class("flex flex-col gap-2 m-0 p-0 border-0").children(
        h.legend.class(legend).children(strings.coverColor),
        h.div.class("flex flex-wrap gap-3").children(
          CoverThemes.map((theme, index) =>
            h.button
              .key(theme.id)
              .class(
                "grid place-items-center size-14 border-3 border-ink rounded-full compact:size-12",
                theme.id === book.theme ? "shadow-picked" : "shadow-hard-2"
              )
              .style({ background: theme.background, color: theme.title })
              .attrs({
                type: "button",
                "aria-pressed": String(theme.id === book.theme),
                "aria-label": fill(strings.coverColorLabel, { number: index + 1 })
              })
              .on("click", ColoringBookMessage.PickedTheme({ theme: theme.id }))
              .children(theme.id === book.theme && Icon(h, "check"))
          )
        )
      ),
      h.fieldset
        .class("flex flex-col gap-2 m-0 p-0 border-0")
        .children(
          h.legend.class(legend).children(strings.paper),
          h.div
            .class("flex flex-wrap gap-2.5")
            .children(
              PaperButton(h, "a4", book.paper, strings.paperA4),
              PaperButton(h, "letter", book.paper, strings.paperLetter)
            )
        ),
      h.button
        .class(button("plain", "gap-3"), "self-start min-h-14 px-4 text-left", book.belongsTo && "bg-mint")
        .attrs({ type: "button", "aria-pressed": String(book.belongsTo) })
        .on("click", ColoringBookMessage.ToggledBelongsTo({ on: !book.belongsTo }))
        .children(
          h.span
            .class("grid place-items-center size-8 border-3 border-ink rounded-lg bg-card")
            .children(book.belongsTo && Icon(h, "check", "flex-none size-5")),
          strings.belongsToggle
        )
    ),
    h.section
      .class(
        "sticky top-3 flex flex-col gap-2 narrow:static narrow:order-1 narrow:max-w-[200px] narrow:mx-auto narrow:w-full"
      )
      .attr("aria-label", strings.coverPreview)
      .children(
        options.sheet &&
          SheetView(
            h,
            options.sheet,
            options.paper,
            "border-3 border-ink rounded-md shadow-hard-6 motion-safe:transition-colors"
          )
      )
  )
}
