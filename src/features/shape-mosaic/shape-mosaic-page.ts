import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Layer, Schema, Duration } from "effect"
import { AsyncResult } from "effect/reactivity"
import { GameProgressLayer, markLevel } from "../../commands/mark-game-progress.ts"
import type { MarkGameProgressCommand } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import type { PlayCueCommand } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AppConfig } from "../../config.ts"
import { ShapeGlass, TanGlass } from "../../constants/shape-mosaic.ts"
import { GalleryTag, appPictureId } from "../../domain/gallery.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  finishRound,
  newLevelSession,
  pickAge,
  sessionBand,
  sessionLevel,
  startSession
} from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import {
  FreeShapes,
  dealPieces,
  dropOnBoard,
  flipPose,
  giveHint,
  isComplete,
  padBox,
  pickDesign,
  piecePose,
  placedPanes,
  recolorPiece,
  trayPieces,
  turnOnBoard,
  turnPose
} from "../../engine/shape-mosaic.ts"
import type { GlassPalette, MosaicPiece, Pose } from "../../engine/shape-mosaic.ts"
import { textFor } from "../../i18n/text.ts"
import { HasVoice } from "../../queries/has-voice.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import { GalleryStore } from "../../services/gallery-store.ts"
import { ToySynth } from "../../services/toy-synth.ts"
import { RailLayout, stageArea } from "../../components/game-kit/rail-layout.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { renderMosaic } from "../../board/mosaic-image.ts"
import { MosaicSoundNames, MosaicSounds } from "./components/mosaic-sounds.ts"
import type { MosaicSoundName } from "./components/mosaic-sounds.ts"
import {
  Board,
  boardOf,
  dealtLevel,
  designName,
  isFree,
  levelOf,
  selectedPiece,
  slotsFor,
  stageOf
} from "./components/mosaic-board.ts"
import { MosaicRail } from "./components/mosaic-rail.ts"
import { FreeNotice, MosaicDoneCard, MosaicReadyCard } from "./components/mosaic-cards.ts"
import { MosaicPromptBar, spokenPrompt } from "./components/mosaic-prompt.ts"
import { Pane, ShapeMosaicEvents, ShapeMosaicMessage, ShapeMosaicModel } from "./shape-mosaic-message.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed, seededRandom } from "../../engine/random.ts"
import { saveToGallery } from "../../commands/save-artwork.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { requestSound } from "../../components/game-kit/sound-toggle.ts"

const Game = "shape-mosaic" as const
const config = AppConfig.shapeMosaic
const ladder = config.ladder

const Glass: GlassPalette = { shapes: ShapeGlass, tans: TanGlass }

class PlayMosaicSound extends Command.Service<PlayMosaicSound>()("shapeMosaic/PlayMosaicSound", {
  args: { sound: Schema.Literals(MosaicSoundNames) }
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const synth = yield* ToySynth
      return ({ sound }) => synth.play(MosaicSounds[sound])
    })
  )
}

class SaveMosaic extends Command.Service<SaveMosaic>()("shapeMosaic/SaveMosaic", {
  args: { panes: Schema.Array(Pane), name: Schema.String },
  success: ShapeMosaicMessage,
  invalidates: () => [GalleryTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const gallery = yield* GalleryStore
      return ({ panes, name }) =>
        renderMosaic(
          panes.map((pane) => ({
            pose: { shape: pane.shape, x: pane.x, y: pane.y, turn: pane.turn, flip: pane.flip },
            glass: pane.glass
          })),
          AppConfig.gallery.imageSize
        ).pipe(
          Effect.map((canvas) => canvas.toDataURL(AppConfig.gallery.imageType, AppConfig.gallery.imageQuality)),
          Effect.flatMap((image) => saveToGallery(gallery, { pictureId: appPictureId(Game), name, image })),
          Effect.match({
            onSuccess: (added) => ShapeMosaicMessage.SucceededSaveMosaic({ droppedOldest: added.droppedOldest }),
            onFailure: () => ShapeMosaicMessage.FailedSaveMosaic()
          })
        )
    })
  )
}

type MosaicCommand =
  | ReturnType<typeof PlayMosaicSound.make>
  | PlayCueCommand
  | MarkGameProgressCommand
  | ReturnType<typeof Celebrate.make>
  | ReturnType<typeof SaveMosaic.make>

const stepOf = (model: ShapeMosaicModel): number => (isFree(model) ? config.freeStep : dealtLevel(model).step)

const snapRadius = (model: ShapeMosaicModel): number => (isFree(model) ? config.freeSnap : dealtLevel(model).snap)

const binsMode = (model: ShapeMosaicModel): boolean => isFree(model) || dealtLevel(model).tray === "bins"

const freshRound = {
  drag: null,
  selected: null,
  misses: 0,
  hints: 0,
  hintSlot: null,
  popped: null,
  pops: 0,
  nudge: null,
  notice: null
} as const

const startRound = (model: ShapeMosaicModel, saved: ReadonlyArray<ProgressMark>, seed: number): ShapeMosaicModel => {
  const session = startSession(model, saved, ladder)
  const random = seededRandom(seed)
  const spec = levelOf(session.level)
  const design = pickDesign(spec.designs, model.played, random) ?? "sun"
  const dealt = dealPieces(slotsFor(design), spec, Glass, random)
  return {
    ...model,
    ...freshRound,
    ...session,
    phase: "playing",
    move: "stay",
    design,
    played: [...model.played.slice(-4), design],
    seed,
    cells: dealt.cells,
    pieces: dealt.pieces,
    nextId: dealt.pieces.length
  }
}

const startFree = (model: ShapeMosaicModel): ShapeMosaicModel => ({
  ...model,
  ...freshRound,
  phase: "free",
  cells: FreeShapes,
  pieces: trayPieces(FreeShapes, Glass),
  nextId: FreeShapes.length
})

const sounds = (on: boolean, ...names: ReadonlyArray<MosaicSoundName>): ReadonlyArray<MosaicCommand> =>
  on ? names.map((sound) => PlayMosaicSound.make({ sound })) : []

interface Plan {
  readonly model: ShapeMosaicModel
  readonly commands: ReadonlyArray<MosaicCommand>
}

const finishPuzzle = (model: ShapeMosaicModel, saved: ReadonlyArray<ProgressMark>, on: boolean): Plan => {
  const played = finishRound(model, saved, judgeRound(model.misses + model.hints, ladder), ladder)
  return {
    model: {
      ...model,
      ...played.session,
      phase: "done",
      move: played.move,
      selected: null,
      hintSlot: null,
      nudge: null,
      drag: null
    },
    commands: [
      markLevel(Game, played.session.level),
      Celebrate.make({}),
      ...(on ? [PlayCue.make({ cue: "fanfare" }), PlayMosaicSound.make({ sound: "shimmer" })] : [])
    ]
  }
}

const afterChange = (
  model: ShapeMosaicModel,
  saved: ReadonlyArray<ProgressMark>,
  on: boolean,
  commands: ReadonlyArray<MosaicCommand>
): Plan => {
  if (model.phase !== "playing" || !isComplete(boardOf(model), model.pieces)) {
    return { model, commands }
  }
  const done = finishPuzzle(model, saved, on)
  return { model: done.model, commands: [...commands, ...done.commands] }
}

const turnPiece = (
  model: ShapeMosaicModel,
  saved: ReadonlyArray<ProgressMark>,
  piece: MosaicPiece,
  change: (pose: Pose) => Pose,
  on: boolean
): Plan => {
  const turned = turnOnBoard(
    boardOf(model),
    model,
    piece,
    change(piecePose(piece)),
    snapRadius(model) * config.turnSnap,
    config.nudgeReach
  )
  return turned === null
    ? { model, commands: [] }
    : afterChange(turned.play, saved, on, sounds(on, turned.placed ? "click" : "turn"))
}

export const ShapeMosaicPageNoDeps = Html.component({
  name: "ShapeMosaicPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: ShapeMosaicModel,
  message: ShapeMosaicMessage,
  events: ShapeMosaicEvents,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) },
    voice: { query: HasVoice, args: ({ props }) => ({ language: props.preferences.language }) }
  },
  restore: (model) => ({ ...model, phase: "ready" as const, drag: null, notice: null, level: null })
}).make({
  init: ($) =>
    $.set({
      phase: "ready",
      ...newLevelSession,
      move: "stay",
      design: "sun",
      played: [],
      seed: 0,
      cells: [],
      pieces: [],
      nextId: 0,
      ...freshRound
    }).run(rollSeed(ShapeMosaicMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ seed }),
    ClickedBack: ($) => $.emit(ShapeMosaicEvents.RequestedBack()),
    ClickedPlay: ($) => {
      const ids = savedMarks($.queries.progress)
      const next = startRound($.model, ids, $.model.seed)
      return $.set(next).run(
        markLevel(Game, sessionLevel($.model, ids, ladder)),
        ...cueIf($.props.preferences.sound, "pop")
      )
    },
    PickedAge: ($, { band }) => {
      const ids = savedMarks($.queries.progress)
      const base = { ...$.model, ...pickAge(band, ids, ladder) }
      const on = $.props.preferences.sound
      if ($.model.phase === "ready" || $.model.phase === "free") {
        return $.set(base).run(...cueIf(on, "blip"))
      }
      return $.set(startRound(base, ids, nextSeed($.model.seed))).run(...cueIf(on, "blip"))
    },
    ClickedTurn: ($) => {
      const piece = selectedPiece($.model) ?? $.model.pieces.find((other) => other.spot === "loose")
      if (piece === undefined) {
        return $.model
      }
      const plan = turnPiece(
        $.model,
        savedMarks($.queries.progress),
        piece,
        (pose) => turnPose(pose, stepOf($.model)),
        $.props.preferences.sound
      )
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedFlip: ($) => {
      const piece = selectedPiece($.model)
      if (piece === undefined) {
        return $.model
      }
      const plan = turnPiece($.model, savedMarks($.queries.progress), piece, flipPose, $.props.preferences.sound)
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedHint: ($) => {
      const model = $.model
      if (model.phase !== "playing") {
        return model
      }
      const hinted = giveHint(boardOf(model), model)
      return hinted === null ? model : $.set(hinted).run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedSpeak: ($) => {
      const voice = AsyncResult.getOrElse($.queries.voice, () => false)
      if (!voice || !$.props.preferences.sound) {
        return $.model
      }
      const text = textFor($.props.preferences.language)
      return $.run(
        SpeakWords.make({
          delay: Duration.millis(config.speakDelayMs),
          words: spokenPrompt($.model, text),
          language: $.props.preferences.language
        })
      )
    },
    ClickedNext: ($) => {
      const next = startRound($.model, savedMarks($.queries.progress), nextSeed($.model.seed))
      return $.set(next).run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedFree: ($) => $.set(startFree($.model)).run(...cueIf($.props.preferences.sound, "pop")),
    ClickedPuzzles: ($) => {
      const next = startRound($.model, savedMarks($.queries.progress), nextSeed($.model.seed))
      return $.set(next).run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedClear: ($) => $.set(startFree($.model)).run(...cueIf($.props.preferences.sound, "blip")),
    ClickedSave: ($) => {
      const panes = placedPanes($.model.pieces)
      if (panes.length === 0) {
        return $.model
      }
      const text = textFor($.props.preferences.language)
      const name = $.model.phase === "free" ? text.strings.games[Game].freeTitle : designName(text, $.model.design)
      return $.run(SaveMosaic.make({ panes, name: `${text.strings.apps[Game].name}: ${name}` }))
    },
    SucceededSaveMosaic: ($, { droppedOldest }) => {
      const text = textFor($.props.preferences.language)
      const step = $.evolve({ notice: droppedOldest ? text.strings.ui.galleryFull : text.strings.ui.finishedBody })
      return $.model.phase === "free"
        ? step.run(Celebrate.make({}), ...cueIf($.props.preferences.sound, "fanfare"))
        : step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    FailedSaveMosaic: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
    ToggledSound: requestSound(ShapeMosaicEvents.RequestedPreferences),
    PressedPiece: ($, { id, x, y, wide }) => {
      const model = $.model
      const piece = model.pieces.find((other) => other.id === id)
      const on = $.props.preferences.sound
      if (piece === undefined) {
        return model
      }
      if (model.phase === "done") {
        return piece.spot === "placed" ? $.set(recolorPiece(model, piece)).run(...sounds(on, "tap")) : model
      }
      if (model.phase !== "playing" && model.phase !== "free") {
        return model
      }
      const onBoard = piece.spot !== "tray"
      return $.set({
        ...model,
        drag: {
          id,
          x,
          y,
          dx: onBoard ? piece.x - x : 0,
          dy: onBoard ? piece.y - y : 0,
          moved: false,
          wide
        },
        selected: id,
        notice: null
      })
    },
    DraggedPiece: ($, { x, y }) => {
      const drag = $.model.drag
      if (drag === null) {
        return $.model
      }
      const started = !drag.moved
      const piece = $.model.pieces.find((other) => other.id === drag.id)
      const fromTray = piece?.spot === "tray"
      const lift = fromTray ? stageOf($.model, drag.wide).cell * config.dragLift : 0
      const next = $.set({
        ...$.model,
        drag: { ...drag, x, y, moved: true, dy: started && fromTray ? -lift : drag.dy }
      })
      return started ? next.run(...sounds($.props.preferences.sound, "lift")) : next
    },
    ReleasedPiece: ($, { x, y, moved }) => {
      const model = $.model
      const drag = model.drag
      const on = $.props.preferences.sound
      const cleared: ShapeMosaicModel = { ...model, drag: null }
      if (drag === null) {
        return model
      }
      const piece = model.pieces.find((other) => other.id === drag.id)
      if (piece === undefined) {
        return $.set(cleared)
      }
      if (!moved || !drag.moved) {
        const plan = turnPiece(
          cleared,
          savedMarks($.queries.progress),
          piece,
          (pose) => turnPose(pose, stepOf(model)),
          on
        )
        return $.set(plan.model).run(...plan.commands)
      }
      const stage = stageOf(model, drag.wide)
      const center = { x: x + drag.dx, y: y + drag.dy }
      const drop = dropOnBoard(boardOf(model), cleared, piece, center, {
        bins: binsMode(model),
        limit: config.freeLimit,
        trayZone: padBox(stage.tray, stage.cell * config.trayDropPad),
        boardPad: stage.cell * config.offBoardPad,
        radius: snapRadius(model),
        nudgeReach: config.nudgeReach,
        countMiss: model.phase === "playing"
      })
      if (drop._tag === "Full") {
        return $.set(cleared)
      }
      if (drop._tag === "Tray") {
        return $.set(drop.play).run(...sounds(on, "tap"))
      }
      const plan = afterChange(drop.play, savedMarks($.queries.progress), on, sounds(on, drop.placed ? "click" : "tap"))
      return $.set(plan.model).run(...plan.commands)
    }
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games[Game]
    const ids = savedMarks(h.queries.progress)
    const band = sessionBand(model, ids, ladder)
    const sound = h.props.preferences.sound
    const voice = h.props.preferences.voice && AsyncResult.getOrElse(h.queries.voice, () => false) && sound
    const shown = model.phase === "ready" && model.pieces.length === 0 ? startRound(model, ids, model.seed) : model
    const free = model.phase === "free"
    return RailLayout(h).children(
      h.div.class("[grid-area:head] flex items-center gap-3 min-w-0").children(
        h.div.class("flex-1 min-w-0").children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name
          })
        ),
        AgeChip(h, {
          variant: "cycle",
          look: "label",
          band,
          label: strings.ageLabel,
          short: strings.age,
          pick: (picked) => ShapeMosaicMessage.PickedAge({ band: picked })
        })
      ),
      h.div
        .class(stageArea, "flex flex-col gap-3 compact:gap-2")
        .children(
          MosaicPromptBar(h, shown, text, voice && model.phase !== "ready"),
          h.div
            .class("relative flex-1 min-h-0 flex flex-col")
            .children(
              Board(h, shown, text),
              model.phase === "ready" && MosaicReadyCard(h, text),
              model.phase === "done" && MosaicDoneCard(h, model, text),
              free && model.notice !== null && FreeNotice(h, model.notice)
            )
        ),
      MosaicRail(h, model, text, sound)
    )
  }
})

export const ShapeMosaicPage = ShapeMosaicPageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      PlayCue.layer,
      GameProgressLayer,
      PlayMosaicSound.layer.pipe(Layer.provide(ToySynth.layer)),
      SaveMosaic.layer
    )
  )
)
