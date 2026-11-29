import { Command, Component, Subscription } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Layer, Schema, Stream } from "effect"
import { AsyncResult } from "effect/reactivity"
import { AppConfig } from "../../config.ts"
import { saveNotice, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { pictureFinish, pictureName as localName } from "../../i18n/content.ts"
import { FinishesFollowingCrayon, MaxCustomColors, MaxPaintDrops, PaintCorners } from "../../constants/palette.ts"
import { addDrop, mixPaint, NoDrops } from "../../engine/mix.ts"
import { asHexColor } from "../../engine/color.ts"
import { ArtworkTag } from "../../domain/artwork.ts"
import type { BoardChange, Finish, ToolSettings } from "../../domain/coloring.ts"
import { GalleryTag } from "../../domain/gallery.ts"
import type { Picture } from "../../domain/picture.ts"
import { Preferences } from "../../domain/preferences.ts"
import { canvasToBlob, fileNameFor, resizeCanvas } from "../../platform/images.ts"
import { confetti } from "./confetti.ts"
import { magicReveal } from "./magic-reveal.ts"
import { GetPicture } from "../../queries/get-picture.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { PrintImage } from "../../commands/print-image.ts"
import { ArtworkStore } from "../../services/artwork-store.ts"
import { Boards } from "../../services/boards.ts"
import { GalleryStore } from "../../services/gallery-store.ts"
import { Host } from "../../services/host.ts"
import { PictureCatalog } from "../../services/picture-catalog.ts"
import { Sound } from "../../services/sound.ts"
import { BoardCanvas } from "./components/board-canvas.ts"
import { InspireCard } from "./components/inspire-card.ts"
import { FinishHint } from "./components/finish-hint.ts"
import { FinishedDialog, StartOverDialog } from "./components/studio-dialogs.ts"
import { StudioHead, StudioRail } from "./components/studio-rail.ts"
import { Tray } from "./components/tray.ts"
import { StudioEvents, StudioMessage } from "./studio-message.ts"

const Cue = Schema.Literals(["blip", "pop", "fanfare"])

export class SaveArtwork extends Command.Service<SaveArtwork>()("studio/SaveArtwork", {
  args: { pictureId: Schema.String },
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
          Effect.ignore
        )
    })
  )
}

export class UndoStroke extends Command.Service<UndoStroke>()("studio/UndoStroke", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const boards = yield* Boards
      return () => boards.undo
    })
  )
}

export class ClearBoard extends Command.Service<ClearBoard>()("studio/ClearBoard", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const boards = yield* Boards
      return () => boards.clear
    })
  )
}

export class StartFresh extends Command.Service<StartFresh>()("studio/StartFresh", {
  args: { pictureId: Schema.String },
  invalidates: () => [ArtworkTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const boards = yield* Boards
      const store = yield* ArtworkStore
      return ({ pictureId }) => boards.clear.pipe(Effect.andThen(store.remove(pictureId)))
    })
  )
}

export class PlayCue extends Command.Service<PlayCue>()("studio/PlayCue", {
  args: { cue: Cue }
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const sound = yield* Sound
      return ({ cue }) => sound[cue]
    })
  )
}

export const Celebrate = Command.make("Celebrate", {}, () =>
  Effect.sync(() => {
    magicReveal(document.querySelector("[data-board]"))
    confetti()
  }).pipe(Effect.as(Component.noop))
)

export const ShowFinished = Command.make("ShowFinished", {}, () =>
  Effect.sleep(AppConfig.reveal.dialogDelay).pipe(Effect.as(StudioMessage.RevealedFinished()))
)

export class FinishPicture extends Command.Service<FinishPicture>()("studio/FinishPicture", {
  args: { pictureId: Schema.String, name: Schema.String },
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
          const image = resizeCanvas(canvas, AppConfig.gallery.imageSize).toDataURL(
            AppConfig.gallery.imageType,
            AppConfig.gallery.imageQuality
          )
          const artwork = yield* boards.artwork
          yield* artworks.save(pictureId, artwork).pipe(Effect.ignore)
          const added = yield* gallery.add({ id: crypto.randomUUID(), pictureId, name, savedAt: Date.now(), image })
          return StudioMessage.SucceededFinishPicture({ image, droppedOldest: added.droppedOldest })
        }).pipe(Effect.orElseSucceed(() => StudioMessage.FailedFinishPicture()))
    })
  )
}

export class SavePicture extends Command.Service<SavePicture>()("studio/SavePicture", {
  args: { name: Schema.String },
  success: StudioMessage
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const boards = yield* Boards
      const host = yield* Host
      return ({ name }) =>
        boards.compose.pipe(
          Effect.flatMap((canvas) => canvasToBlob(canvas, AppConfig.download.imageType)),
          Effect.flatMap((blob) => host.saveFile(fileNameFor(name, AppConfig.download.fileSuffix), blob)),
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
  props: Schema.Struct({ pictureId: Schema.String, preferences: Preferences }),
  model: Schema.Struct({
    edits: Schema.Number,
    status: Schema.Literals(["loading", "ready", "failed"]),
    startOverOpen: Schema.Boolean,
    finishedOpen: Schema.Boolean,
    finished: Schema.NullOr(Schema.String),
    notice: Schema.NullOr(Schema.String),
    menuOpen: Schema.Boolean,
    magicOpen: Schema.Boolean,
    mixOpen: Schema.Boolean,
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
    hostFeatures: { query: GetHostFeatures, args: () => ({}) }
  }
})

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

const customColorChange = (
  preferences: Preferences,
  color: string
): Pick<Preferences, "ink" | "customColors"> | null => {
  const ink = asHexColor(color)
  if (ink === null) {
    return null
  }
  const customColors = [ink, ...preferences.customColors.filter((existing) => existing !== ink)].slice(
    0,
    MaxCustomColors
  )
  return { ink, customColors }
}

const finishOf = (result: AsyncResult.AsyncResult<Picture, unknown>, text: Text): string | null =>
  AsyncResult.match(result, {
    onInitial: () => null,
    onFailure: () => null,
    onSuccess: ({ value }) => pictureFinish(value, text.language)
  })

const requestPreferences = (preferences: Preferences, change: Partial<Preferences>) =>
  StudioEvents.RequestedPreferences({ preferences: { ...preferences, ...change } })

const finishForNewCrayon = ($: {
  readonly model: { readonly magicOpen: boolean }
  readonly props: { readonly preferences: Preferences }
}): Finish => {
  const current = $.props.preferences.finish
  return $.model.magicOpen && FinishesFollowingCrayon.includes(current) ? current : "plain"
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
    magicOpen: false,
    mixOpen: false,
    penErase: false,
    drops: NoDrops,
    inspireBig: false
  }),
  update: {
    ClickedBack: ($) => $.emit(StudioEvents.RequestedClose()),
    PickedMode: ($, { mode }) => $.emit(requestPreferences($.props.preferences, { mode })),
    PickedCrayon: ($, { ink }) =>
      $.emit(requestPreferences($.props.preferences, { ink, finish: finishForNewCrayon($) })),
    PickedCustomColor: ($, { color }) => {
      const change = customColorChange($.props.preferences, color)
      return change === null
        ? $.model
        : $.emit(requestPreferences($.props.preferences, { ...change, finish: finishForNewCrayon($) }))
    },
    PickedFinish: ($, { finish }) =>
      $.evolve({ magicOpen: false }).emit(requestPreferences($.props.preferences, { finish })),
    PickedBrushSize: ($, { px }) => $.emit(requestPreferences($.props.preferences, { brushSize: px })),
    PickedSticker: ($, { sticker }) => $.emit(requestPreferences($.props.preferences, { sticker })),
    PickedStickerSize: ($, { px }) => $.emit(requestPreferences($.props.preferences, { stickerSize: px })),
    ToggledSound: ($, { pressed }) =>
      $.evolve({ menuOpen: false }).emit(requestPreferences($.props.preferences, { sound: pressed })),
    ToggledMenu: ($) => $.evolve({ menuOpen: (open) => !open }),
    ToggledMagic: ($) => $.evolve({ magicOpen: (open) => !open, mixOpen: false }),
    PickedPenErase: ($, { erase }) => $.evolve({ penErase: erase }),
    ToggledMix: ($) => $.evolve({ mixOpen: (open) => !open, magicOpen: false }),
    AddedDrop: ($, { pigment }) => {
      const step = $.evolve({ drops: (drops) => addDrop(drops, pigment, MaxPaintDrops) })
      return $.props.preferences.sound ? step.run(PlayCue.make({ cue: "blip" })) : step
    },
    ClickedEmptyMix: ($) => $.evolve({ drops: NoDrops }),
    ClickedUseMix: ($) => {
      const color = mixPaint($.model.drops, PaintCorners)
      const change = color === null ? null : customColorChange($.props.preferences, color)
      return change === null
        ? $.model
        : $.evolve({ mixOpen: false }).emit(requestPreferences($.props.preferences, { ...change, finish: "plain" }))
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
      return cue !== null && $.props.preferences.sound ? step.run(PlayCue.make({ cue })) : step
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
        .run(Celebrate.make())
        .run(ShowFinished.make())
      return $.props.preferences.sound ? step.run(PlayCue.make({ cue: "fanfare" })) : step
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
        Stream.fromEffect(Effect.as(Effect.sleep(AppConfig.autosaveDelay), StudioMessage.RequestedSave()))
      )
  ],
  view: (h, model) => {
    const preferences = h.props.preferences
    const text = textFor(preferences.language)
    const title = pictureName(h.queries.picture, text)
    const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
    const example = exampleOf(h.queries.picture)
    const finish = finishOf(h.queries.picture, text)
    return h.section
      .class(
        "fixed inset-0 grid [grid-template-areas:'rail_head_tray'_'rail_stage_tray'] grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pl-(--gutter-left) pr-(--gutter-right) bg-bg tall:[grid-template-areas:'rail_head'_'rail_stage'_'rail_tray'] tall:grid-cols-[auto_minmax(0,1fr)] tall:grid-rows-[auto_minmax(0,1fr)_auto] compact:[grid-template-areas:'head'_'stage'_'rail'_'tray'] compact:grid-cols-[minmax(0,1fr)] compact:grid-rows-[auto_minmax(0,1fr)_auto_auto] compact:gap-2.5"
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
                .class("absolute px-[18px] py-3 border-3 border-ink rounded-[14px] bg-card")
                .attr("role", "alert")
                .children(text.strings.ui.loadFailed)
          ),
        Tray(
          h,
          settingsOf(preferences, model.penErase),
          preferences.customColors,
          model.magicOpen,
          {
            open: model.mixOpen,
            drops: model.drops
          },
          text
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
      GetPicture.layer
    ).pipe(
      Layer.provideMerge(Boards.layer),
      Layer.provide(Layer.mergeAll(ArtworkStore.layer, GalleryStore.layer, PictureCatalog.layer))
    )
  )
)
