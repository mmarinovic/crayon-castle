import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Layer, Option, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { AppConfig } from "../../config.ts"
import { fill, plural, saveNotice, textFor } from "../../i18n/text.ts"
import type { StartedArtwork } from "../../domain/artwork.ts"
import { ImageLoadFailed, SaveFailed } from "../../domain/errors.ts"
import { GalleryTag } from "../../domain/gallery.ts"
import type { GalleryItem } from "../../domain/gallery.ts"
import { Preferences, ThemeFilter } from "../../domain/preferences.ts"
import { dataUrlToBlob, fileNameFor, fileToCanvas } from "../../platform/images.ts"
import { traceRegions } from "../../engine/trace-regions.ts"
import { CustomPicturesTag } from "../../domain/custom-picture.ts"
import type { Picture } from "../../domain/picture.ts"
import { ListCustomPictures } from "../../queries/list-custom-pictures.ts"
import { PictureCatalog } from "../../services/picture-catalog.ts"
import { countPictures, filterPictures } from "../../catalog/filter.ts"
import { Pictures } from "../../catalog/pictures.ts"
import { GetPictureOfTheDay } from "../../queries/get-picture-of-the-day.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { PrintImage } from "../../commands/print-image.ts"
import { ClearSavedData } from "../../commands/app-settings.ts"
import { ListGallery } from "../../queries/list-gallery.ts"
import { ListStartedArtwork } from "../../queries/list-started-artwork.ts"
import { GalleryStore } from "../../services/gallery-store.ts"
import { Host } from "../../services/host.ts"
import { ClearAllDialog, ContributeSection, HomeFooter, HomeIntro } from "./components/home-info.ts"
import { PackShelf } from "./components/pack-shelf.ts"
import { DailyCard } from "./components/daily-card.ts"
import { CategoryBar } from "./components/category-bar.ts"
import { searchPictures } from "../../catalog/search.ts"
import { GalleryGrid, GalleryViewer } from "./components/gallery.ts"
import { LibraryBar } from "./components/library-bar.ts"
import { PictureGrid } from "./components/picture-grid.ts"
import { ImportStatus, LibraryEvents, LibraryMessage, LibraryTab } from "./library-message.ts"
import type { PictureId } from "../../domain/ids.ts"
import { GalleryItemId } from "../../domain/ids.ts"

class SaveGalleryItem extends Command.Service<SaveGalleryItem>()("library/SaveGalleryItem", {
  args: { id: GalleryItemId },
  success: LibraryMessage
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const gallery = yield* GalleryStore
      const host = yield* Host
      return ({ id }) =>
        gallery.list.pipe(
          Effect.map((items) => Option.fromNullishOr(items.find((item) => item.id === id))),
          Effect.flatMap(
            Option.match({
              onNone: () => Effect.fail(new SaveFailed({ reason: "unavailable" })),
              onSome: (item) =>
                dataUrlToBlob(item.image).pipe(
                  Effect.catchTag("ImageLoadFailed", () => Effect.fail(new SaveFailed({ reason: "unavailable" }))),
                  Effect.flatMap((blob) =>
                    host.saveFile(fileNameFor(item.name, AppConfig.download.galleryFileSuffix), blob)
                  )
                )
            })
          ),
          Effect.match({
            onSuccess: () => LibraryMessage.SucceededSaveGalleryItem(),
            onFailure: (error) => LibraryMessage.FailedSaveGalleryItem({ reason: error.reason })
          })
        )
    })
  )
}

const nameFromFile = (file: File, fallback: string): string => {
  const stem = file.name
    .replace(/\.[^.]+$/, "")
    .replaceAll(/[-_]+/g, " ")
    .trim()
  return stem.length > 0 && stem.length <= 32 ? stem.charAt(0).toUpperCase() + stem.slice(1) : fallback
}

class ImportPicture extends Command.Service<ImportPicture>()("library/ImportPicture", {
  args: { file: Schema.instanceOf(File), fallbackName: Schema.String },
  success: LibraryMessage,
  mode: "switch",
  invalidates: () => [CustomPicturesTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const catalog = yield* PictureCatalog
      return ({ file, fallbackName }) =>
        fileToCanvas(file, AppConfig.tracing.gridSize).pipe(
          Effect.map((canvas) => {
            const size = AppConfig.tracing.gridSize
            const context = canvas.getContext("2d", { willReadFrequently: true })
            return context ? traceRegions(context.getImageData(0, 0, size, size).data, size, AppConfig.tracing) : ""
          }),
          Effect.filterOrFail(
            (svg) => svg.length > 0,
            () => new ImageLoadFailed({ source: "upload" })
          ),
          Effect.flatMap((svg) => catalog.addCustom(nameFromFile(file, fallbackName), svg)),
          Effect.match({
            onSuccess: (picture) => LibraryMessage.SucceededImportPicture({ pictureId: picture.id }),
            onFailure: () => LibraryMessage.FailedImportPicture()
          })
        )
    })
  )
}

class RemoveGalleryItem extends Command.Service<RemoveGalleryItem>()("library/RemoveGalleryItem", {
  args: { id: GalleryItemId },
  invalidates: () => [GalleryTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const gallery = yield* GalleryStore
      return ({ id }) =>
        gallery
          .remove(id)
          .pipe(Effect.catchTags({ StorageFull: () => Effect.void, StorageUnavailable: () => Effect.void }))
    })
  )
}

const LibraryDef = Html.component({
  name: "LibraryPage",
  props: Schema.Struct({ preferences: Preferences, theme: ThemeFilter, startTab: LibraryTab }),
  model: Schema.Struct({
    tab: LibraryTab,
    viewing: Schema.NullOr(GalleryItemId),
    confirmingDelete: Schema.Boolean,
    confirmingClearAll: Schema.Boolean,
    notice: Schema.NullOr(Schema.String),
    importStatus: ImportStatus,
    query: Schema.String
  }),
  message: LibraryMessage,
  events: LibraryEvents,
  queries: {
    started: { query: ListStartedArtwork, args: () => ({}) },
    custom: { query: ListCustomPictures, args: () => ({}) },
    gallery: { query: ListGallery, args: () => ({}) },
    daily: { query: GetPictureOfTheDay, args: () => ({}) },
    hostFeatures: { query: GetHostFeatures, args: () => ({}) }
  }
})

const valueOr = <A>(result: AsyncResult.AsyncResult<A, unknown>, fallback: A): A =>
  AsyncResult.match(result, {
    onInitial: () => fallback,
    onFailure: () => fallback,
    onSuccess: ({ value }) => value
  })

const panel = "flex flex-col gap-[18px]"

const NoStarted: StartedArtwork = {}
const NoGallery: ReadonlyArray<GalleryItem> = []
const NoPictures: ReadonlyArray<Picture> = []

export const LibraryPageNoDeps = LibraryDef.make({
  init: ($) => ({
    tab: $.props.startTab,
    viewing: null,
    confirmingDelete: false,
    confirmingClearAll: false,
    notice: null,
    importStatus: "idle",
    query: ""
  }),
  update: {
    SelectedTab: ($, { tab }) => $.evolve({ tab }),
    UpdatedSearch: ($, { query }) => $.evolve({ query, tab: "pictures" }),
    ClickedClearSearch: ($) => $.evolve({ query: "" }),
    ClickedClearAll: ($) => $.evolve({ confirmingClearAll: true }),
    RequestedCloseClearAll: ($) => $.evolve({ confirmingClearAll: false }),
    ClickedConfirmClearAll: ($) => $.evolve({ confirmingClearAll: false }).run(ClearSavedData.make({})),
    ClickedHome: ($) => $.emit(LibraryEvents.RequestedCastle()),
    PickedTheme: ($, { theme }) => $.emit(LibraryEvents.PickedTheme({ theme })),
    ClickedPicture: ($, { pictureId }) => $.emit(LibraryEvents.Picked({ pictureId })),
    ClickedGalleryItem: ($, { id }) => $.evolve({ viewing: id, confirmingDelete: false, notice: null }),
    RequestedCloseViewer: ($) => $.evolve({ viewing: null, confirmingDelete: false, notice: null }),
    ClickedSaveGalleryItem: ($) =>
      $.model.viewing === null ? $.model : $.run(SaveGalleryItem.make({ id: $.model.viewing })),
    ClickedPrintGalleryItem: ($) => {
      const item =
        $.queries.gallery._tag === "Success"
          ? $.queries.gallery.value.find((entry) => entry.id === $.model.viewing)
          : undefined
      return item ? $.run(PrintImage.make({ image: item.image })) : $.model
    },
    SucceededSaveGalleryItem: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
    FailedSaveGalleryItem: ($, { reason }) =>
      $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
    ClickedDeleteGalleryItem: ($) => $.evolve({ confirmingDelete: true }),
    ClickedConfirmDeleteGalleryItem: ($) =>
      $.model.viewing === null
        ? $.model
        : $.evolve({ viewing: null, confirmingDelete: false }).run(RemoveGalleryItem.make({ id: $.model.viewing })),
    ChoseImportFiles: ($, { files: [file] }) =>
      file === undefined
        ? $.model
        : $.evolve({ importStatus: "working" }).run(
            ImportPicture.make({ file, fallbackName: textFor($.props.preferences.language).strings.ui.makeYourOwn })
          ),
    SucceededImportPicture: ($, { pictureId }) =>
      $.evolve({ importStatus: "idle" }).emit(LibraryEvents.Picked({ pictureId })),
    FailedImportPicture: ($) => $.evolve({ importStatus: "failed" })
  },
  view: (h, model) => {
    const theme = h.props.theme
    const text = textFor(h.props.preferences.language)
    const started = valueOr(h.queries.started, NoStarted)
    const gallery = valueOr(h.queries.gallery, NoGallery)
    const features = valueOr(h.queries.hostFeatures, NoHostFeatures)
    const daily = valueOr(h.queries.daily, null)
    const isStarted = (pictureId: PictureId) => started[pictureId] !== undefined
    const library: ReadonlyArray<Picture> = [...valueOr(h.queries.custom, NoPictures), ...Pictures]
    const countFor = (candidate: ThemeFilter) => countPictures(library, candidate, isStarted)
    const searching = model.query.trim().length > 0
    const pictures = searching
      ? searchPictures(library, model.query, text).map((hit) => hit.picture)
      : filterPictures(library, theme, isStarted)
    const canImport = !searching && theme === "custom"
    const home = !searching && theme === "all"

    const tab = model.tab
    return h.main
      .class("flex flex-col gap-3.5 max-w-[1320px] mx-auto pb-12 pl-(--gutter-left) pr-(--gutter-right)")
      .children(
        LibraryBar(
          h,
          {
            query: model.query,
            tab,
            galleryCount: gallery.length
          },
          text
        ),
        tab === "gallery"
          ? h.section
              .class(panel)
              .children(
                h.h2.class("mt-1 mb-0 font-display text-[1.6rem]").children(text.strings.ui.galleryTab),
                GalleryGrid(h, gallery, text)
              )
          : h.section.class(panel).children(
              searching
                ? h.p
                    .class("m-0 text-muted")
                    .attr("role", "status")
                    .children(
                      pictures.length === 0
                        ? fill(text.strings.ui.searchNothing, { query: model.query.trim() })
                        : plural(text, text.strings.ui.searchResults, pictures.length, { query: model.query.trim() })
                    )
                : home
                  ? [
                      HomeIntro(h, text),
                      daily !== null && DailyCard(h, daily, started[daily.id], text),
                      PackShelf(h, { pictures: library, countFor }, text)
                    ]
                  : CategoryBar(
                      h,
                      { theme, pictures: library, hasPictures: (candidate) => countFor(candidate) > 0 },
                      text
                    ),
              !home &&
                PictureGrid(
                  h,
                  {
                    pictures,
                    started,
                    emptyText: searching
                      ? ""
                      : theme === "mine"
                        ? text.strings.ui.noStarted
                        : text.strings.ui.noPictures,
                    importStatus: canImport ? model.importStatus : null
                  },
                  text
                )
            ),
        home && tab === "pictures" && ContributeSection(h, text),
        home &&
          tab === "pictures" &&
          HomeFooter(h, Object.keys(started).length > 0 || gallery.length > 0 || countFor("custom") > 0, text),
        ClearAllDialog(h, model.confirmingClearAll, text),
        GalleryViewer(
          h,
          {
            item: gallery.find((item) => item.id === model.viewing),
            canSave: features.canSave,
            canPrint: features.canPrint,
            confirmingDelete: model.confirmingDelete,
            notice: model.notice
          },
          text
        )
      )
  }
})

export const LibraryPage = LibraryPageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      ListStartedArtwork.layer,
      ListCustomPictures.layer,
      ImportPicture.layer,
      ListGallery.layer,
      GetPictureOfTheDay.layer,
      GetHostFeatures.layer,
      PrintImage.layer,
      SaveGalleryItem.layer,
      RemoveGalleryItem.layer,
      ClearSavedData.layer
    )
  )
)
