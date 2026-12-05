import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { PrintImage } from "../../commands/print-image.ts"
import { DrawingNotSaved, FinishedDrawing } from "../../commands/symmetry-pad.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import { SaveFailed } from "../../domain/errors.ts"
import { GalleryTag, appPictureId } from "../../domain/gallery.ts"
import { Preferences } from "../../domain/preferences.ts"
import { SongIds } from "../../constants/music-painting-songs.ts"
import type { SongId } from "../../constants/music-painting-songs.ts"
import { saveNotice, textFor } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { GalleryStore } from "../../services/gallery-store.ts"
import { Host } from "../../services/host.ts"
import { MusicPaintingPads } from "../../services/music-painting-pads.ts"
import { MusicPaintingSynth } from "../../services/music-painting-synth.ts"
import { button } from "../../styles/ui.ts"
import { StageHint } from "../../components/game-kit/magic-controls.ts"
import {
  DrawerRow,
  FinishedPanel,
  PadDrawerSheet,
  PadLayout,
  StartOverDialog
} from "../../components/game-kit/pad-kit.ts"
import { InstrumentSwatches, MusicStage, SoundPrompt, TempoButtons } from "./components/music-controls.ts"
import { SongChip, SongsSheet } from "./components/song-picker.ts"
import { MusicDock, MusicSide } from "./components/music-panel.ts"
import { Instrument, MusicPaintingMessage, MusicPaintingModel, Song } from "./music-painting-message.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { exportFile, galleryImage, saveToGallery } from "../../commands/save-artwork.ts"

const pictureId = "music-painting"

const knownSong = (song: string | null): SongId | null => SongIds.find((id) => id === song) ?? null

class UndoMusicMark extends Command.Service<UndoMusicMark>()("paint/UndoMusicMark", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* MusicPaintingPads
      return () => pads.undo
    })
  )
}

class ClearMusicPad extends Command.Service<ClearMusicPad>()("paint/ClearMusicPad", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* MusicPaintingPads
      return () => pads.clear
    })
  )
}

class LoadMusicSong extends Command.Service<LoadMusicSong>()("paint/LoadMusicSong", {
  args: { song: Song }
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* MusicPaintingPads
      return ({ song }) => pads.loadSong(song)
    })
  )
}

class PreviewInstrument extends Command.Service<PreviewInstrument>()("paint/PreviewInstrument", {
  args: { instrument: Instrument }
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* MusicPaintingPads
      return ({ instrument }) => pads.preview(instrument)
    })
  )
}

class FinishMusicPainting extends Command.Service<FinishMusicPainting>()("paint/FinishMusicPainting", {
  args: { name: Schema.String },
  success: FinishedDrawing,
  error: DrawingNotSaved,
  invalidates: () => [GalleryTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* MusicPaintingPads
      const gallery = yield* GalleryStore
      return ({ name }) =>
        Effect.gen(function* () {
          const canvas = yield* pads.compose(true)
          return yield* saveToGallery(gallery, {
            pictureId: appPictureId(pictureId),
            name,
            image: galleryImage(canvas)
          })
        }).pipe(Effect.mapError(() => new DrawingNotSaved()))
    })
  )
}

class SaveMusicPainting extends Command.Service<SaveMusicPainting>()("paint/SaveMusicPainting", {
  args: { name: Schema.String },
  success: Schema.Void,
  error: SaveFailed
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* MusicPaintingPads
      const host = yield* Host
      return ({ name }) =>
        pads.compose(false).pipe(
          Effect.mapError(() => new SaveFailed({ reason: "unavailable" })),
          Effect.flatMap((canvas) => exportFile(host, canvas, name))
        )
    })
  )
}

const MusicPaintingLayer = Layer.mergeAll(
  UndoMusicMark.layer,
  ClearMusicPad.layer,
  LoadMusicSong.layer,
  PreviewInstrument.layer,
  FinishMusicPainting.layer,
  SaveMusicPainting.layer,
  PlayCue.layer,
  PrintImage.layer,
  GetHostFeatures.layer
).pipe(Layer.provideMerge(MusicPaintingPads.layer), Layer.provide(MusicPaintingSynth.layerWebAudio))

export const MusicPaintingEvents = UiSchema.TaggedEnum({
  RequestedPreferences: { preferences: Preferences }
})

export const MusicPaintingPage = Html.component({
  name: "MusicPaintingPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: MusicPaintingModel,
  message: MusicPaintingMessage,
  events: MusicPaintingEvents,
  queries: { hostFeatures: { query: GetHostFeatures, args: () => ({}) } },
  restore: (model) => ({ ...model, playing: false, song: null, songsOpen: false, drawer: null })
})
  .make({
    init: () => ({
      instrument: "piano",
      tempo: "slow",
      playing: false,
      played: false,
      marks: 0,
      song: null,
      songsOpen: false,
      startOverOpen: false,
      finishedOpen: false,
      finished: null,
      notice: null,
      drawer: null
    }),
    update: {
      PickedInstrument: ($, { instrument }) => {
        const step = $.evolve({ instrument, drawer: null })
        return $.props.preferences.sound ? step.run(PreviewInstrument.make({ instrument })) : step
      },
      PickedTempo: ($, { tempo }) => {
        const step = $.evolve({ tempo, drawer: null })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      },
      OpenedDrawer: ($, { drawer }) => $.evolve({ drawer }),
      ClosedDrawer: ($) => $.evolve({ drawer: null }),
      ClickedPlay: ($) => $.evolve({ playing: !$.model.playing, played: true }),
      ClickedTurnSoundOn: ($) =>
        $.emit(MusicPaintingEvents.RequestedPreferences({ preferences: { ...$.props.preferences, sound: true } })),
      ChangedPad: ($, { marks, song }) =>
        $.evolve({ marks, song: knownSong(song), playing: marks === 0 ? false : $.model.playing }),
      ClickedSongs: ($) => {
        const step = $.evolve({ songsOpen: true })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      },
      RequestedCloseSongs: ($) => $.evolve({ songsOpen: false }),
      PickedSong: ($, { song }) =>
        $.evolve({ songsOpen: false, playing: true, played: true, song }).run(LoadMusicSong.make({ song })),
      ClickedUndo: ($) => $.run(UndoMusicMark.make()),
      ClickedStartOver: ($) => $.evolve({ startOverOpen: true }),
      RequestedCloseStartOver: ($) => $.evolve({ startOverOpen: false }),
      ClickedConfirmStartOver: ($) =>
        $.evolve({ startOverOpen: false, playing: false, played: false }).run(ClearMusicPad.make()),
      ClickedDone: ($) =>
        $.evolve({ playing: false }).run(
          FinishMusicPainting.make({
            name: textFor($.props.preferences.language).strings.apps[pictureId].name
          }).pipe(
            Command.match({
              onSuccess: ({ image, droppedOldest }) =>
                MusicPaintingMessage.SucceededFinishMusicPainting({ image, droppedOldest }),
              onFailure: () => MusicPaintingMessage.FailedFinishMusicPainting()
            })
          )
        ),
      SucceededFinishMusicPainting: ($, { image, droppedOldest }) => {
        const step = $.evolve({
          finished: image,
          finishedOpen: true,
          notice: droppedOldest ? textFor($.props.preferences.language).strings.ui.galleryFull : null
        }).run(Celebrate.make())
        return step.run(...cueIf($.props.preferences.sound, "fanfare"))
      },
      FailedFinishMusicPainting: ($) =>
        $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
      ClickedSavePainting: ($) =>
        $.run(
          SaveMusicPainting.make({ name: textFor($.props.preferences.language).strings.apps[pictureId].name }).pipe(
            Command.match({
              onSuccess: () => MusicPaintingMessage.SucceededSaveMusicPainting(),
              onFailure: (error) => MusicPaintingMessage.FailedSaveMusicPainting({ reason: error.reason })
            })
          )
        ),
      SucceededSaveMusicPainting: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
      FailedSaveMusicPainting: ($, { reason }) =>
        $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
      ClickedPrintPainting: ($) =>
        $.model.finished === null ? $.model : $.run(PrintImage.make({ image: $.model.finished })),
      ClickedPaintAgain: ($) =>
        $.evolve({ finishedOpen: false, notice: null, played: false }).run(ClearMusicPad.make()),
      ClickedKeepPainting: ($) => $.evolve({ finishedOpen: false, notice: null })
    },
    view: (h, model) => {
      const text = textFor(h.props.preferences.language)
      const strings = text.strings.games[pictureId]
      const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
      const sound = h.props.preferences.sound
      return h.main.children(
        PadLayout(h, {
          header: [
            h.div.class("flex items-center gap-3").children(
              h.div.class("flex-1 min-w-0").children(
                GameHeader(h, {
                  text,
                  title: text.strings.apps[pictureId].name,
                  speak: { text: text.strings.games[pictureId].intro, preferences: h.props.preferences }
                })
              ),
              !model.finishedOpen &&
                h.button
                  .class(button("done", "gap-2"), "min-h-12 text-[1.05rem] font-display disabled:opacity-40")
                  .attrs({ type: "button", "aria-label": text.strings.ui.done, title: text.strings.ui.done })
                  .disabled(model.marks === 0)
                  .on("click", MusicPaintingMessage.ClickedDone())
                  .children(Icon(h, "check"), h.span.class("compact:sr-only").children(text.strings.ui.done))
            )
          ],
          stage: [
            model.song !== null && !model.finishedOpen && SongChip(h, model.song, text),
            MusicStage(h, {
              settings: { instrument: model.instrument, tempo: model.tempo, playing: model.playing, sound },
              label: strings.board,
              onChange: ({ marks, song }) => MusicPaintingMessage.ChangedPad({ marks, song })
            }),
            !sound && SoundPrompt(h, { message: MusicPaintingMessage.ClickedTurnSoundOn() }, text),
            model.marks === 0 && !model.finishedOpen && StageHint(h, strings.hint)
          ],
          side: model.finishedOpen
            ? [
                FinishedPanel(
                  h,
                  {
                    notice: model.notice,
                    canSave: features.canSave,
                    canPrint: features.canPrint,
                    again: strings.paintAgain,
                    keep: strings.keepPainting,
                    onSave: MusicPaintingMessage.ClickedSavePainting(),
                    onPrint: MusicPaintingMessage.ClickedPrintPainting(),
                    onAgain: MusicPaintingMessage.ClickedPaintAgain(),
                    onKeep: MusicPaintingMessage.ClickedKeepPainting()
                  },
                  text
                )
              ]
            : MusicSide(h, model, text),
          dock: model.finishedOpen ? undefined : MusicDock(h, model, text)
        }),
        PadDrawerSheet(
          h,
          {
            open: model.drawer !== null && !model.finishedOpen,
            title: strings.instruments,
            onClose: MusicPaintingMessage.ClosedDrawer(),
            children: [
              InstrumentSwatches(
                h,
                {
                  current: model.instrument,
                  onPick: (instrument) => MusicPaintingMessage.PickedInstrument({ instrument })
                },
                text
              ),
              DrawerRow(h, {
                label: strings.tempo,
                children: [
                  TempoButtons(
                    h,
                    {
                      tempo: model.tempo,
                      wide: true,
                      onPick: (tempo) => MusicPaintingMessage.PickedTempo({ tempo })
                    },
                    text
                  )
                ]
              })
            ]
          },
          text
        ),
        SongsSheet(
          h,
          {
            open: model.songsOpen,
            current: model.song,
            onOpen: MusicPaintingMessage.ClickedSongs(),
            onClose: MusicPaintingMessage.RequestedCloseSongs(),
            onPick: (song) => MusicPaintingMessage.PickedSong({ song })
          },
          text
        ),
        StartOverDialog(
          h,
          {
            open: model.startOverOpen,
            body: strings.startOverBody,
            onOpen: MusicPaintingMessage.ClickedStartOver(),
            onClose: MusicPaintingMessage.RequestedCloseStartOver(),
            onConfirm: MusicPaintingMessage.ClickedConfirmStartOver()
          },
          text
        )
      )
    }
  })
  .pipe(Component.provide(MusicPaintingLayer))
