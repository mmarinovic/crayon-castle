import { Command, Component, Subscription } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema, Stream } from "effect"
import { AsyncResult } from "effect/reactivity"
import { AppConfig } from "../../config.ts"
import { saveNotice, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { pictureFinish, pictureName as localName } from "../../i18n/content.ts"
import { FinishesFollowingCrayon, MaxPaintDrops, PaintCorners } from "../../constants/palette.ts"
import { addDrop, mixPaint, NoDrops } from "../../engine/mix.ts"
import { ArtworkTag } from "../../domain/artwork.ts"
import type { BoardChange, Finish, ToolSettings } from "../../domain/coloring.ts"
import { GalleryTag } from "../../domain/gallery.ts"
import type { Picture } from "../../domain/picture.ts"
import { withCustomColor, withRecentInk, Preferences } from "../../domain/preferences.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { GetPicture } from "../../queries/get-picture.ts"
import { ListMyStickers } from "../../queries/list-my-stickers.ts"
import { Stickers } from "../../constants/stickers.ts"
import type { Sticker } from "../../constants/stickers.ts"
import type { MySticker } from "../../services/my-sticker-store.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { PrintImage } from "../../commands/print-image.ts"
import { ArtworkStore } from "../../services/artwork-store.ts"
import { Boards } from "../../services/boards.ts"
import { GalleryStore } from "../../services/gallery-store.ts"
import { Host } from "../../services/host.ts"
import { BoardCanvas } from "./components/board-canvas.ts"
import { InspireCard } from "./components/inspire-card.ts"
import { FinishHint } from "./components/finish-hint.ts"
import { FinishedDialog, StartOverDialog } from "./components/studio-dialogs.ts"
import { StudioHead, StudioRail } from "./components/studio-rail.ts"
import { Tray } from "./components/tray.ts"
import { StudioEvents, StudioMessage } from "./studio-message.ts"
import { CelebrateBoard } from "../../commands/celebrate.ts"
import { exportFile, galleryImage, saveToGallery } from "../../commands/save-artwork.ts"
import { PictureId } from "../../domain/ids.ts"

class SaveArtwork extends Command.Service<SaveArtwork>()("studio/SaveArtwork", {
  args: { pictureId: PictureId },
  mode: "queue",
  invalidates: () => [ArtworkTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const boards = yield* Boards
      const store = yield* ArtworkStore
      return ({ pictureId }) =>
        boards.artwork.pipe(
          Effect.flatMap((artwork) => store.save(pictureId, artwork)),
          Effect.catchTags({
            BoardNotReady: () => Effect.void,
            StorageFull: () => Effect.void,
            StorageUnavailable: () => Effect.void
          })
        )
    })
  )
}

class UndoStroke extends Command.Service<UndoStroke>()("studio/UndoStroke", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const boards = yield* Boards
      return () => boards.undo
    })
  )
}

class ClearBoard extends Command.Service<ClearBoard>()("studio/ClearBoard", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const boards = yield* Boards
      return () => boards.clear
    })
  )
}

class StartFresh extends Command.Service<StartFresh>()("studio/StartFresh", {
  args: { pictureId: PictureId },
  invalidates: () => [ArtworkTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const boards = yield* Boards
      const store = yield* ArtworkStore
      return ({ pictureId }) =>
        boards.clear.pipe(
          Effect.andThen(store.remove(pictureId)),
          Effect.catchTag("StorageUnavailable", () => Effect.void)
        )
    })
  )
}

const ShowFinished = Command.make("ShowFinished", {}, () =>
  Effect.sleep(Duration.millis(AppConfig.reveal.dialogDelayMs)).pipe(Effect.as(StudioMessage.RevealedFinished()))
)

class FinishPicture extends Command.Service<FinishPicture>()("studio/FinishPicture", {
  args: { pictureId: PictureId, name: Schema.String },
  success: StudioMessage,
  invalidates: () => [GalleryTag, ArtworkTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const boards = yield* Boards
      const gallery = yield* GalleryStore
      const artworks = yield* ArtworkStore
      return ({ pictureId, name }) =>
        Effect.gen(function* () {
          const canvas = yield* boards.compose
          const image = galleryImage(canvas)
          const artwork = yield* boards.artwork
          yield* artworks
            .save(pictureId, artwork)
            .pipe(Effect.catchTags({ StorageFull: () => Effect.void, StorageUnavailable: () => Effect.void }))
          const added = yield* saveToGallery(gallery, { pictureId, name, image })
          return StudioMessage.SucceededFinishPicture(added)
        }).pipe(Effect.orElseSucceed(() => StudioMessage.FailedFinishPicture()))
    })
  )
}

class SavePicture extends Command.Service<SavePicture>()("studio/SavePicture", {
  args: { name: Schema.String },
  success: StudioMessage
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const boards = yield* Boards
      const host = yield* Host
      return ({ name }) =>
        boards.compose.pipe(
          Effect.flatMap((canvas) => exportFile(host, canvas, name)),
          Effect.match({
            onSuccess: () => StudioMessage.SucceededSavePicture(),
            onFailure: (error) =>
              StudioMessage.FailedSavePicture({ reason: error._tag === "SaveFailed" ? error.reason : "unavailable" })
          })
        )
    })
  )
}

const cueFor = (change: BoardChange) => (change === "fill" ? "blip" : change === "sticker" ? "pop" : null)

const settingsOf = (preferences: Preferences, penErase: boolean): ToolSettings => ({
  mode: preferences.mode,
  ink: preferences.ink,
  finish: preferences.finish,
  brushSize: preferences.brushSize,
  sticker: preferences.sticker,
  stickerSize: preferences.stickerSize,
  penErase
})

const StudioDef = Html.component({
  name: "StudioPage",
  props: Schema.Struct({ pictureId: PictureId, preferences: Preferences }),
  model: Schema.Struct({
    edits: Schema.Number,
    status: Schema.Literals(["loading", "ready", "failed"]),
    startOverOpen: Schema.Boolean,
    finishedOpen: Schema.Boolean,
    finished: Schema.NullOr(Schema.String),
    notice: Schema.NullOr(Schema.String),
    menuOpen: Schema.Boolean,
    panel: Schema.Literals(["none", "magic", "mix"]),
    penErase: Schema.Boolean,
    drops: Schema.Struct({
      red: Schema.Number,
      yellow: Schema.Number,
      blue: Schema.Number,
      white: Schema.Number,
      black: Schema.Number
    }),
    inspireBig: Schema.Boolean
  }),
  message: StudioMessage,
  events: StudioEvents,
  queries: {
    picture: { query: GetPicture, args: ({ props }) => ({ id: props.pictureId }) },
    hostFeatures: { query: GetHostFeatures, args: () => ({}) },
    myStickers: { query: ListMyStickers, args: () => ({}) }
  }
})

const trayStickers = (result: AsyncResult.AsyncResult<ReadonlyArray<MySticker>, unknown>): ReadonlyArray<Sticker> => [
  ...Stickers,
  ...AsyncResult.getOrElse(result, (): ReadonlyArray<MySticker> => []).map((item) => ({ id: item.id, url: item.image }))
]

const withKnownSticker = (
  preferences: Preferences,
  result: AsyncResult.AsyncResult<ReadonlyArray<MySticker>, unknown>
): Preferences =>
  AsyncResult.isSuccess(result) && !trayStickers(result).some((item) => item.id === preferences.sticker)
    ? { ...preferences, sticker: Stickers[0]?.id ?? preferences.sticker }
    : preferences

const pictureName = (result: AsyncResult.AsyncResult<Picture, unknown>, text: Text): string =>
  AsyncResult.match(result, {
    onInitial: () => "",
    onFailure: () => "",
    onSuccess: ({ value }) => localName(value, text.language)
  })

const exampleOf = (result: AsyncResult.AsyncResult<Picture, unknown>): string | null =>
  AsyncResult.match(result, {
    onInitial: () => null,
    onFailure: () => null,
    onSuccess: ({ value }) => value.example
  })

const finishOf = (result: AsyncResult.AsyncResult<Picture, unknown>, text: Text): string | null =>
  AsyncResult.match(result, {
    onInitial: () => null,
    onFailure: () => null,
    onSuccess: ({ value }) => pictureFinish(value, text.language)
  })

const requestPreferences = (preferences: Preferences, change: Partial<Preferences>) => {
  const next = { ...preferences, ...change }
  return StudioEvents.RequestedPreferences({
    preferences: next.ink === preferences.ink ? next : { ...next, recentInks: withRecentInk(next.recentInks, next.ink) }
  })
}

const finishForNewCrayon = ($: {
  readonly model: { readonly panel: "none" | "magic" | "mix" }
  readonly props: { readonly preferences: Preferences }
}): Finish => {
  const current = $.props.preferences.finish
  return $.model.panel === "magic" && FinishesFollowingCrayon.includes(current) ? current : "plain"
}

export const StudioPageNoDeps = StudioDef.make({
  init: () => ({
    edits: 0,
    status: "loading",
    startOverOpen: false,
    finishedOpen: false,
    finished: null,
    notice: null,
    menuOpen: false,
    panel: "none",
    penErase: false,
    drops: NoDrops,
    inspireBig: false
  }),
  update: {
    PickedMode: ($, { mode }) => $.emit(requestPreferences($.props.preferences, { mode })),
    PickedCrayon: ($, { ink }) =>
      $.emit(requestPreferences($.props.preferences, { ink, finish: finishForNewCrayon($) })),
    PickedCustomColor: ($, { color }) => {
      const change = withCustomColor($.props.preferences, color)
      return change === null
        ? $.model
        : $.emit(requestPreferences($.props.preferences, { ...change, finish: finishForNewCrayon($) }))
    },
    PickedFinish: ($, { finish }) =>
      $.evolve({ panel: "none" }).emit(requestPreferences($.props.preferences, { finish })),
    PickedBrushSize: ($, { px }) => $.emit(requestPreferences($.props.preferences, { brushSize: px })),
    PickedSticker: ($, { sticker }) => $.emit(requestPreferences($.props.preferences, { sticker })),
    PickedStickerSize: ($, { px }) => $.emit(requestPreferences($.props.preferences, { stickerSize: px })),
    ToggledSound: ($, { sound }) =>
      $.evolve({ menuOpen: false }).emit(requestPreferences($.props.preferences, { sound })),
    ToggledMenu: ($) => $.evolve({ menuOpen: (open) => !open }),
    ToggledMagic: ($) => $.evolve({ panel: (panel) => (panel === "magic" ? "none" : "magic") }),
    PickedPenErase: ($, { erase }) => $.evolve({ penErase: erase }),
    ToggledMix: ($) => $.evolve({ panel: (panel) => (panel === "mix" ? "none" : "mix") }),
    AddedDrop: ($, { pigment }) => {
      const step = $.evolve({ drops: (drops) => addDrop(drops, pigment, MaxPaintDrops) })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedEmptyMix: ($) => $.evolve({ drops: NoDrops }),
    ClickedUseMix: ($) => {
      const color = mixPaint($.model.drops, PaintCorners)
      const change = color === null ? null : withCustomColor($.props.preferences, color)
      return change === null
        ? $.model
        : $.evolve({ panel: (panel) => (panel === "mix" ? "none" : panel) }).emit(
            requestPreferences($.props.preferences, { ...change, finish: "plain" })
          )
    },
    ToggledInspire: ($) =>
      $.evolve({ inspireBig: false }).emit(
        requestPreferences($.props.preferences, { inspire: !$.props.preferences.inspire })
      ),
    ToggledInspireSize: ($) => $.evolve({ inspireBig: (big) => !big }),
    RevealedFinished: ($) => $.evolve({ finishedOpen: true }),
    ClickedUndo: ($) => $.evolve({ edits: (edits) => edits + 1 }).run(UndoStroke.make()),
    ClickedStartOver: ($) => $.evolve({ startOverOpen: true, menuOpen: false }),
    RequestedCloseStartOver: ($) => $.evolve({ startOverOpen: false }),
    ClickedConfirmStartOver: ($) =>
      $.evolve({ startOverOpen: false, edits: (edits) => edits + 1 }).run(ClearBoard.make()),
    CompletedAttachBoard: ($) => $.evolve({ status: "ready" }),
    FailedAttachBoard: ($) => $.evolve({ status: "failed" }),
    ChangedBoard: ($, { change }) => {
      const step = $.evolve({ edits: (edits) => edits + 1 })
      const cue = cueFor(change)
      return step.run(...cueIf(cue !== null && $.props.preferences.sound, cue))
    },
    RequestedSave: ($) => $.run(SaveArtwork.make({ pictureId: $.props.pictureId })),
    ClickedDone: ($) =>
      $.run(
        FinishPicture.make({
          pictureId: $.props.pictureId,
          name: pictureName($.queries.picture, textFor($.props.preferences.language))
        })
      ),
    SucceededFinishPicture: ($, { image, droppedOldest }) => {
      const step = $.evolve({
        finished: image,
        notice: droppedOldest ? textFor($.props.preferences.language).strings.ui.galleryFull : null
      })
        .run(CelebrateBoard.make())
        .run(ShowFinished.make())
      return step.run(...cueIf($.props.preferences.sound, "fanfare"))
    },
    FailedFinishPicture: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
    RequestedCloseFinished: ($) => $.evolve({ finishedOpen: false }),
    ClickedSavePicture: ($) =>
      $.run(SavePicture.make({ name: pictureName($.queries.picture, textFor($.props.preferences.language)) })),
    ClickedPrintPicture: ($) =>
      $.model.finished === null ? $.model : $.run(PrintImage.make({ image: $.model.finished })),
    SucceededSavePicture: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
    FailedSavePicture: ($, { reason }) =>
      $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
    ClickedColorAgain: ($) =>
      $.evolve({ finishedOpen: false, notice: null }).run(StartFresh.make({ pictureId: $.props.pictureId })),
    ClickedKeepColoring: ($) => $.evolve({ finishedOpen: false }),
    ClickedMorePictures: ($) => $.evolve({ finishedOpen: false }).emit(StudioEvents.RequestedClose())
  },
  subscriptions: ({ model }) => [
    model.edits > 0 &&
      Subscription.make("autosave", model.edits, () =>
        Stream.fromEffect(
          Effect.as(Effect.sleep(Duration.millis(AppConfig.autosaveDelayMs)), StudioMessage.RequestedSave())
        )
      )
  ],
  view: (h, model) => {
    const preferences = withKnownSticker(h.props.preferences, h.queries.myStickers)
    const text = textFor(preferences.language)
    const title = pictureName(h.queries.picture, text)
    const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
    const example = exampleOf(h.queries.picture)
    const finish = finishOf(h.queries.picture, text)
    return h.section
      .attr("data-playing", "")
      .class(
        "fixed inset-x-0 top-0 bottom-(--bar-space) mx-auto max-w-[calc(100dvh-var(--bar-space)+264px)] tall:max-w-none compact:max-w-none grid [grid-template-areas:'rail_head_tray'_'rail_stage_tray'] grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pl-(--gutter-left) pr-(--gutter-right) bg-bg tall:[grid-template-areas:'rail_head'_'rail_stage'_'rail_tray'] tall:grid-cols-[auto_minmax(0,1fr)] tall:grid-rows-[auto_minmax(0,1fr)_auto] compact:[grid-template-areas:'head'_'stage'_'rail'_'tray'] compact:grid-cols-[minmax(0,1fr)] compact:grid-rows-[auto_minmax(0,1fr)_auto_auto] compact:gap-2.5 compact:pt-[calc(env(safe-area-inset-top,0px)+8px)] compact:pb-[calc(env(safe-area-inset-bottom,0px)+8px)] compact:pl-[max(10px,env(safe-area-inset-left,0px))] compact:pr-[max(10px,env(safe-area-inset-right,0px))]"
      )
      .children(
        StudioHead(h, title, text),
        StudioRail(
          h,
          {
            mode: preferences.mode,
            sound: preferences.sound,
            menuOpen: model.menuOpen,
            inspire: example === null ? null : preferences.inspire
          },
          text
        ),
        h.div
          .class("[grid-area:stage] relative min-h-0 min-w-0 grid place-items-center @container-size")
          .children(
            BoardCanvas(h, { pictureId: h.props.pictureId, settings: settingsOf(preferences, model.penErase) }, text),
            example !== null && preferences.inspire && InspireCard(h, example, model.inspireBig, text),
            finish !== null && FinishHint(h, finish, preferences.mode === "pen"),
            model.status === "failed" &&
              h.p
                .class("absolute px-[18px] py-3 border-3 border-ink rounded-2xl bg-card")
                .attr("role", "alert")
                .children(text.strings.ui.loadFailed)
          ),
        Tray(
          h,
          settingsOf(preferences, model.penErase),
          preferences.customColors,
          preferences.recentInks,
          model.panel === "magic",
          {
            open: model.panel === "mix",
            drops: model.drops
          },
          text,
          trayStickers(h.queries.myStickers)
        ),
        StartOverDialog(h, model.startOverOpen, text),
        FinishedDialog(
          h,
          {
            open: model.finishedOpen,
            image: model.finished,
            title,
            notice: model.notice,
            canSave: features.canSave,
            canPrint: features.canPrint
          },
          text
        )
      )
  }
})

export const StudioPage = StudioPageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      SaveArtwork.layer,
      UndoStroke.layer,
      ClearBoard.layer,
      StartFresh.layer,
      PlayCue.layer,
      FinishPicture.layer,
      SavePicture.layer,
      GetHostFeatures.layer,
      PrintImage.layer,
      GetPicture.layer,
      ListMyStickers.layer
    ).pipe(Layer.provideMerge(Boards.layer))
  )
)
