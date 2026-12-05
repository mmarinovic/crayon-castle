import type { Html } from "@effect/ui/html"
import { Button, Dialog } from "@effect/ui-kit"
import { Icon } from "../../../components/icon.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import type { ColoringBook } from "../../../services/coloring-book-store.ts"
import { button, ui } from "../../../styles/ui.ts"
import { ColoringBookMessage } from "../coloring-book-message.ts"
import { bookSheets, paperOf, titleOf } from "../book-sources.ts"
import type { Sources } from "../book-sources.ts"
import { SheetView } from "./sheet-view.ts"

const NewBookCard = (h: Html.H<ColoringBookMessage>, text: Text) =>
  h.button
    .key("new-book")
    .class(ui.card, "bg-cream items-center justify-center min-h-[260px]")
    .attr("type", "button")
    .on("click", ColoringBookMessage.ClickedNewBook())
    .children(
      h.span
        .class("grid place-items-center size-24 border-3 border-dashed border-ink rounded-full bg-card")
        .children(Icon(h, "plus", "flex-none size-12")),
      h.span.class(ui.cardName, "text-center").children(text.strings.games["coloring-book"].newBook)
    )

const SmallButton = (
  h: Html.H<ColoringBookMessage>,
  message: ColoringBookMessage,
  label: string,
  tone: "plain" | "warn" = "plain"
) =>
  h.button
    .class(button(tone), "grid place-items-center size-12 p-0")
    .attrs({ type: "button", "aria-label": label, title: label })
    .on("click", message)

const BookCard = (h: Html.H<ColoringBookMessage>, book: ColoringBook, sources: Sources, text: Text) => {
  const strings = text.strings.games["coloring-book"]
  const title = titleOf(book, text)
  const cover = bookSheets(book, sources, text)[0]
  return h.div
    .key(book.id)
    .class(ui.card, "bg-card hover:rotate-0 hover:translate-y-0")
    .children(
      h.button
        .class("flex flex-col gap-2 p-0 bg-transparent border-0 text-left text-ink")
        .attrs({ type: "button", "aria-label": fill(strings.openBook, { title }) })
        .on("click", ColoringBookMessage.ClickedOpenBook({ id: book.id }))
        .children(
          h.div
            .class("w-[70%] mx-auto shadow-hard-3 rounded-sm")
            .children(cover && SheetView(h, cover, paperOf(book), "rounded-sm border-2 border-ink")),
          h.span.class(ui.cardName, "line-clamp-2").children(title),
          h.span.class(ui.cardDate).children(plural(text, strings.pageCount, book.pages.length))
        ),
      h.div
        .class("flex justify-center gap-2 narrow:gap-1")
        .children(
          SmallButton(h, ColoringBookMessage.ClickedOpenBook({ id: book.id }), strings.stepPrint).children(
            Icon(h, "printer")
          ),
          SmallButton(h, ColoringBookMessage.ClickedEditBook({ id: book.id }), strings.editBook).children(
            Icon(h, "pen")
          ),
          SmallButton(h, ColoringBookMessage.ClickedDeleteBook({ id: book.id }), strings.deleteBook, "warn").children(
            Icon(h, "trash")
          )
        )
    )
}

export const BookList = (
  h: Html.H<ColoringBookMessage>,
  books: ReadonlyArray<ColoringBook>,
  sources: Sources,
  text: Text
) => {
  const strings = text.strings.games["coloring-book"]
  return h.section.class("flex flex-col gap-4").children(
    h.h2.class("m-0 font-display text-[1.6rem]").children(strings.myBooks),
    h.div
      .class("grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-[22px] narrow:grid-cols-2 narrow:gap-3.5")
      .children(
        NewBookCard(h, text),
        books.map((book) => BookCard(h, book, sources, text))
      ),
    books.length === 0 && h.p.class(ui.empty).children(strings.noBooks)
  )
}

export const DeleteBookDialog = (h: Html.H<ColoringBookMessage>, open: boolean, text: Text) => {
  const strings = text.strings.games["coloring-book"]
  return Dialog(h, {
    key: "delete-book",
    props: { open },
    onEmit: {
      RequestedOpen: () => undefined,
      RequestedClose: () => ColoringBookMessage.RequestedCloseDelete(),
      Settled: () => undefined
    },
    view: (dialog) =>
      h.div
        .class(ui.dialogHost)
        .children(
          dialog
            .portal(h.dialog)
            ?.children(
              dialog.backdrop(h.div.class(ui.dialogBackdrop)),
              dialog
                .viewport(h.div.class(ui.dialogViewport))
                .children(
                  dialog
                    .popup(h.div.class(ui.dialog))
                    .children(
                      dialog.title(h.h2.class(ui.dialogTitle)).children(strings.deleteTitle),
                      dialog.description(h.p.class(ui.dialogText)).children(strings.deleteBody),
                      h.div
                        .class(ui.dialogActions)
                        .children(
                          Button(h, { onPress: ColoringBookMessage.ClickedConfirmDelete() })
                            .class(button("warn"))
                            .children(strings.deleteConfirm),
                          dialog.close(h.button.class(button())).children(text.strings.ui.cancel)
                        )
                    )
                )
            )
        )
  })
}
