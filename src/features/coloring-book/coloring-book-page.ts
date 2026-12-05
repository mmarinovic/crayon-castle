import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import { AppConfig } from "../../config.ts"
import { SaveFailed } from "../../domain/errors.ts"
import { BookPaperColor } from "../../constants/coloring-book.ts"
import type { GalleryItem } from "../../domain/gallery.ts"
import type { Picture } from "../../domain/picture.ts"
import { Preferences } from "../../domain/preferences.ts"
import { clampText, coverPageFor, isBookReady, movePage, togglePage } from "../../engine/coloring-book.ts"
import { plural, saveNotice, textFor } from "../../i18n/text.ts"
import { fileNameFor } from "../../platform/images.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { ListColoringBooks } from "../../queries/list-coloring-books.ts"
import { ListCustomPictures } from "../../queries/list-custom-pictures.ts"
import { ListGallery } from "../../queries/list-gallery.ts"
import { ColoringBookPrinter, PaperSizeSchema, SheetSchema } from "../../services/coloring-book-printer.ts"
import { ColoringBook, ColoringBooksTag, ColoringBookStore } from "../../services/coloring-book-store.ts"
import { Host } from "../../services/host.ts"
import { button } from "../../styles/ui.ts"
import { bookSheets, emptyBook, paperOf, resolvePages, shelfPictures, shelvesFor, titleOf } from "./book-sources.ts"
import type { Sources } from "./book-sources.ts"
import { BookScreen, ColoringBookMessage } from "./coloring-book-message.ts"
import { BookList, DeleteBookDialog } from "./components/book-list.ts"
import { BookPrint } from "./components/book-print.ts"
import { CoverEditor } from "./components/cover-editor.ts"
import { PagePicker } from "./components/page-picker.ts"
import { StepBar } from "./components/step-bar.ts"
import { Celebrate } from "../../commands/celebrate.ts"

class SaveColoringBook extends Command.Service<SaveColoringBook>()("coloring-book/SaveColoringBook", {
  args: { book: ColoringBook },
  success: ColoringBookMessage,
  mode: "queue",
  invalidates: () => [ColoringBooksTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const store = yield* ColoringBookStore
      return ({ book }) => {
        const id = book.id.length > 0 ? book.id : crypto.randomUUID()
        return store.save({ ...book, id, updatedAt: Date.now() }).pipe(
          Effect.match({
            onSuccess: () => ColoringBookMessage.SucceededSaveColoringBook({ id }),
            onFailure: () => ColoringBookMessage.FailedSaveColoringBook()
          })
        )
      }
    })
  )
}

class RemoveColoringBook extends Command.Service<RemoveColoringBook>()("coloring-book/RemoveColoringBook", {
  args: { id: Schema.String },
  invalidates: () => [ColoringBooksTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const store = yield* ColoringBookStore
      return ({ id }) =>
        store
          .remove(id)
          .pipe(Effect.catchTags({ StorageFull: () => Effect.void, StorageUnavailable: () => Effect.void }))
    })
  )
}

class PrintColoringBook extends Command.Service<PrintColoringBook>()("coloring-book/PrintColoringBook", {
  args: { sheets: Schema.Array(SheetSchema), paper: PaperSizeSchema }
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const printer = yield* ColoringBookPrinter
      return ({ sheets, paper }) => printer.print(sheets, paper, AppConfig.coloringBook.printPageTrim, BookPaperColor)
    })
  )
}

class SaveColoringBookImages extends Command.Service<SaveColoringBookImages>()("coloring-book/SaveColoringBookImages", {
  args: { sheets: Schema.Array(SheetSchema), paper: PaperSizeSchema, name: Schema.String, background: Schema.String },
  success: ColoringBookMessage
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const printer = yield* ColoringBookPrinter
      const host = yield* Host
      return ({ sheets, paper, name, background }) =>
        Effect.forEach(
          sheets,
          (sheet, index) =>
            printer.render(sheet, paper, AppConfig.coloringBook.imageDpi, background).pipe(
              Effect.catchTags({
                CanvasContextUnavailable: () => Effect.fail(new SaveFailed({ reason: "unavailable" })),
                CanvasExportFailed: () => Effect.fail(new SaveFailed({ reason: "unavailable" }))
              }),
              Effect.flatMap((blob) =>
                host.saveFile(
                  fileNameFor(name, `${String(index + 1).padStart(2, "0")}-${AppConfig.coloringBook.fileSuffix}`),
                  blob
                )
              )
            ),
          { discard: true }
        ).pipe(
          Effect.match({
            onSuccess: () => ColoringBookMessage.SucceededSaveColoringBookImages({ count: sheets.length }),
            onFailure: (error) => ColoringBookMessage.FailedSaveColoringBookImages({ reason: error.reason })
          })
        )
    })
  )
}

const ColoringBookDef = Html.component({
  name: "ColoringBookPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: Schema.Struct({
    screen: BookScreen,
    draft: ColoringBook,
    shelf: Schema.String,
    sheet: Schema.Number,
    notice: Schema.NullOr(Schema.String),
    busy: Schema.Boolean,
    deleting: Schema.NullOr(Schema.String)
  }),
  message: ColoringBookMessage,
  queries: {
    books: { query: ListColoringBooks, args: () => ({}) },
    custom: { query: ListCustomPictures, args: () => ({}) },
    gallery: { query: ListGallery, args: () => ({}) },
    hostFeatures: { query: GetHostFeatures, args: () => ({}) }
  }
})

interface QueryResults {
  readonly books: AsyncResult.AsyncResult<ReadonlyArray<ColoringBook>, unknown>
  readonly custom: AsyncResult.AsyncResult<ReadonlyArray<Picture>, unknown>
  readonly gallery: AsyncResult.AsyncResult<ReadonlyArray<GalleryItem>, unknown>
}

const sourcesOf = (queries: QueryResults): Sources => ({
  custom: AsyncResult.getOrElse(queries.custom, (): ReadonlyArray<Picture> => []),
  gallery: AsyncResult.getOrElse(queries.gallery, (): ReadonlyArray<GalleryItem> => [])
})

const booksOf = (queries: QueryResults): ReadonlyArray<ColoringBook> =>
  AsyncResult.getOrElse(queries.books, (): ReadonlyArray<ColoringBook> => [])

const ready = (book: ColoringBook) => isBookReady(book.pages, AppConfig.coloringBook.minPages)

export const ColoringBookPageNoDeps = ColoringBookDef.make({
  init: () => ({
    screen: "books",
    draft: emptyBook(),
    shelf: "",
    sheet: 0,
    notice: null,
    busy: false,
    deleting: null
  }),
  update: {
    ClickedNewBook: ($) => {
      const step = $.evolve({ screen: "pages", draft: emptyBook(), sheet: 0, notice: null })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedOpenBook: ($, { id }) => {
      const book = booksOf($.queries).find((item) => item.id === id)
      return book === undefined ? $.model : $.evolve({ screen: "print", draft: book, sheet: 0, notice: null })
    },
    ClickedEditBook: ($, { id }) => {
      const book = booksOf($.queries).find((item) => item.id === id)
      return book === undefined ? $.model : $.evolve({ screen: "pages", draft: book, sheet: 0, notice: null })
    },
    ClickedDeleteBook: ($, { id }) => $.evolve({ deleting: id }),
    RequestedCloseDelete: ($) => $.evolve({ deleting: null }),
    ClickedConfirmDelete: ($) =>
      $.model.deleting === null
        ? $.model
        : $.evolve({ deleting: null }).run(RemoveColoringBook.make({ id: $.model.deleting })),
    ClickedMyBooks: ($) => {
      const step = $.evolve({ screen: "books", notice: null })
      return ready($.model.draft) ? step.run(SaveColoringBook.make({ book: $.model.draft })) : step
    },
    ClickedStep: ($, { step }) => {
      if (step !== "pages" && !ready($.model.draft)) {
        return $.model
      }
      const moved = $.evolve({ screen: step, sheet: 0, notice: null })
      const saved = ready($.model.draft) ? moved.run(SaveColoringBook.make({ book: $.model.draft })) : moved
      return saved.run(...cueIf($.props.preferences.sound, "blip"))
    },
    PickedShelf: ($, { shelf }) => $.evolve({ shelf }),
    ToggledPage: ($, { key }) => {
      const before = $.model.draft.pages
      const pages = togglePage(before, key, AppConfig.coloringBook.maxPages)
      if (pages === before) {
        return $.evolve({ notice: textFor($.props.preferences.language).strings.games["coloring-book"].bookFull })
      }
      const step = $.evolve({ draft: { ...$.model.draft, pages }, notice: null })
      return step.run(...cueIf($.props.preferences.sound, pages.length > before.length ? "pop" : "blip"))
    },
    ClickedMovePage: ($, { key, offset }) =>
      $.evolve({
        draft: { ...$.model.draft, pages: movePage($.model.draft.pages, $.model.draft.pages.indexOf(key), offset) }
      }),
    ClickedRemovePage: ($, { key }) =>
      $.evolve({ draft: { ...$.model.draft, pages: $.model.draft.pages.filter((page) => page !== key) } }),
    UpdatedTitle: ($, { title }) =>
      $.evolve({ draft: { ...$.model.draft, title: clampText(title, AppConfig.coloringBook.maxTitleLength) } }),
    UpdatedName: ($, { name }) =>
      $.evolve({ draft: { ...$.model.draft, childName: clampText(name, AppConfig.coloringBook.maxNameLength) } }),
    PickedCover: ($, { key }) => {
      const step = $.evolve({ draft: { ...$.model.draft, cover: key } })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    PickedTheme: ($, { theme }) => {
      const step = $.evolve({ draft: { ...$.model.draft, theme } })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    PickedPaper: ($, { paper }) => $.evolve({ draft: { ...$.model.draft, paper } }),
    ToggledBelongsTo: ($, { on }) => $.evolve({ draft: { ...$.model.draft, belongsTo: on } }),
    ClickedPreviousSheet: ($) => {
      const step = $.evolve({ sheet: (sheet) => Math.max(0, sheet - 1) })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedNextSheet: ($) => {
      const text = textFor($.props.preferences.language)
      const last = bookSheets($.model.draft, sourcesOf($.queries), text).length - 1
      const step = $.evolve({ sheet: (sheet) => Math.min(last, sheet + 1) })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedPrint: ($) => {
      const text = textFor($.props.preferences.language)
      return $.run(
        PrintColoringBook.make({
          sheets: bookSheets($.model.draft, sourcesOf($.queries), text),
          paper: paperOf($.model.draft)
        })
      )
    },
    ClickedSaveImages: ($) => {
      if ($.model.busy) {
        return $.model
      }
      const text = textFor($.props.preferences.language)
      return $.evolve({ busy: true, notice: null }).run(
        SaveColoringBookImages.make({
          sheets: bookSheets($.model.draft, sourcesOf($.queries), text),
          paper: paperOf($.model.draft),
          name: titleOf($.model.draft, text),
          background: BookPaperColor
        })
      )
    },
    ClickedFinish: ($) => {
      const step = $.evolve({ screen: "books", notice: null })
        .run(SaveColoringBook.make({ book: $.model.draft }))
        .run(Celebrate.make())
      return step.run(...cueIf($.props.preferences.sound, "fanfare"))
    },
    SucceededSaveColoringBook: ($, { id }) =>
      $.evolve({
        draft: { ...$.model.draft, id },
        notice:
          $.model.screen === "print"
            ? textFor($.props.preferences.language).strings.games["coloring-book"].savedBook
            : $.model.notice
      }),
    FailedSaveColoringBook: ($) =>
      $.evolve({ notice: textFor($.props.preferences.language).strings.games["coloring-book"].saveBookFailed }),
    SucceededSaveColoringBookImages: ($, { count }) => {
      const text = textFor($.props.preferences.language)
      return $.evolve({ busy: false, notice: plural(text, text.strings.games["coloring-book"].imagesSaved, count) })
    },
    FailedSaveColoringBookImages: ($, { reason }) =>
      $.evolve({ busy: false, notice: saveNotice(textFor($.props.preferences.language), reason) })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games["coloring-book"]
    const sources = sourcesOf(h.queries)
    const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
    const draft = model.draft
    const isReady = ready(draft)
    const header = GameHeader(h, {
      text,
      title: text.strings.apps["coloring-book"].name,
      speak: { text: text.strings.games["coloring-book"].intro, preferences: h.props.preferences }
    })
    const shell = (fixed: boolean) =>
      h.main
        .attr("data-playing", fixed ? "" : undefined)
        .class(
          "flex flex-col gap-3 w-full max-w-[1100px] mx-auto pt-[calc(env(safe-area-inset-top,0px)+10px)] pl-(--gutter-left) pr-(--gutter-right)",
          fixed
            ? "h-[calc(100dvh-var(--bar-space))] pb-[calc(env(safe-area-inset-bottom,0px)+12px)] overflow-hidden"
            : "min-h-dvh pb-[calc(env(safe-area-inset-bottom,0px)+16px)]"
        )
    const steps = (current: "pages" | "cover" | "print") => StepBar(h, current, isReady, text)
    switch (model.screen) {
      case "books":
        return shell(false).children(
          header,
          h.p
            .class(
              "self-start m-0 px-3.5 py-1.5 border-2 border-ink rounded-full bg-card text-muted text-[0.95rem] narrow:text-[0.85rem] narrow:rounded-2xl"
            )
            .children(strings.intro),
          BookList(h, booksOf(h.queries), sources, text),
          DeleteBookDialog(h, model.deleting !== null, text)
        )
      case "pages": {
        const shelves = shelvesFor(sources, text)
        const shelf = shelves.some((item) => item.id === model.shelf) ? model.shelf : (shelves[0]?.id ?? "")
        return shell(false).children(
          header,
          steps("pages"),
          PagePicker(
            h,
            {
              shelves,
              shelf,
              pictures: shelfPictures(shelf, sources, text),
              chosen: resolvePages(draft.pages, sources, text),
              pageKeys: draft.pages
            },
            text
          )
        )
      }
      case "cover": {
        const pages = resolvePages(draft.pages, sources, text)
        return shell(false).children(
          header,
          steps("cover"),
          CoverEditor(
            h,
            {
              book: draft,
              pages,
              cover: coverPageFor(
                pages.map((page) => page.key),
                draft.cover
              ),
              sheet: bookSheets(draft, sources, text)[0],
              paper: paperOf(draft)
            },
            text
          ),
          h.div.class("sticky bottom-0 flex justify-end pt-2 pb-[env(safe-area-inset-bottom,0px)]").children(
            h.button
              .class(button("done", "gap-2"), "min-h-14 px-6 text-[1.1rem]")
              .attr("type", "button")
              .on("click", ColoringBookMessage.ClickedStep({ step: "print" }))
              .children(strings.next, Icon(h, "back", "flex-none size-[22px] rotate-180"))
          )
        )
      }
      case "print":
        return shell(true).children(
          header,
          steps("print"),
          BookPrint(
            h,
            {
              sheets: bookSheets(draft, sources, text),
              index: model.sheet,
              paper: paperOf(draft),
              canPrint: features.canPrint,
              canSave: features.canSave,
              busy: model.busy,
              notice: model.notice
            },
            text
          )
        )
    }
  }
})

export const ColoringBookPage = ColoringBookPageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      ListColoringBooks.layer,
      ListCustomPictures.layer,
      ListGallery.layer,
      GetHostFeatures.layer,
      SaveColoringBook.layer,
      RemoveColoringBook.layer,
      PrintColoringBook.layer,
      SaveColoringBookImages.layer,
      PlayCue.layer
    ).pipe(Layer.provide(Layer.mergeAll(ColoringBookStore.layer, ColoringBookPrinter.layerBrowser)))
  )
)
