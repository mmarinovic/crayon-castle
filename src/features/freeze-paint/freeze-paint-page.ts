import { Command, Component, Mount } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import type { Array as Arr } from "effect"
import { AsyncResult } from "effect/reactivity"
import { GameProgressLayer, markLevelUp } from "../../commands/mark-game-progress.ts"
import type { MarkGameProgressCommand } from "../../commands/mark-game-progress.ts"
import { ClearToy, FinishToyArt, PaintToyLayer, SaveToyArt, UndoToy } from "../../commands/paint-toys.ts"
import { PrintImage } from "../../commands/print-image.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  finishRound,
  newLevelSession,
  pickAge,
  sessionBand,
  sessionLevel,
  startSession
} from "../../engine/level-session.ts"
import { levelAt } from "../../engine/staircase.ts"
import { CueOutcomes, tallyCue, judgeCue, levelHasBlue, planCue } from "../../engine/freeze-paint.ts"
import type { FreezeCue, FreezeLevel } from "../../engine/freeze-paint.ts"
import { nextSeed } from "../../engine/random.ts"
import { fill, plural, saveNotice, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { HasVoice } from "../../queries/has-voice.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import { FreezePaintMusic } from "../../services/freeze-paint-music.ts"
import { ToyHint, ToyNotice, ToyStage, toySurface } from "../../components/game-kit/toy-stage.ts"
import {
  DrawerSwatches,
  PadDrawerSheet,
  PadLayout,
  StartOverDialog,
  startInk
} from "../../components/game-kit/pad-kit.ts"
import { RhythmReadyCard } from "../../components/game-kit/rhythm-kit.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { CueBadge, cueLine, feedbackLine, strings } from "./components/cue-badge.ts"
import { FinishedSide, PlayDock, PlaySide } from "./components/freeze-side.ts"
import { Game, FreezePaintMessage, FreezePaintModel, config } from "./freeze-paint-message.ts"
import { AttachFreezeBoard } from "./components/attach-freeze-board.ts"
import type { FreezeSettings } from "./components/attach-freeze-board.ts"
import type { FreezeBoardEvent } from "../../board/freeze-board.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { appPictureId } from "../../domain/gallery.ts"
import type { ProgressMark } from "../../domain/progress.ts"

const ladder = config.ladder
const levels: Arr.NonEmptyReadonlyArray<FreezeLevel> = config.levels

class PlayFreezeMusic extends Command.Service<PlayFreezeMusic>()("freezePaint/PlayFreezeMusic", {
  args: { mode: Schema.Literals(["lively", "slow"]) }
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const music = yield* FreezePaintMusic
      return ({ mode }) => music.play(mode)
    })
  )
}

class HushFreezeMusic extends Command.Service<HushFreezeMusic>()("freezePaint/HushFreezeMusic", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const music = yield* FreezePaintMusic
      return () => music.hush
    })
  )
}

class PlayFreezeSparkle extends Command.Service<PlayFreezeSparkle>()("freezePaint/PlayFreezeSparkle", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const music = yield* FreezePaintMusic
      return () => music.sparkle
    })
  )
}

export const WaitForCue = Command.make(
  "WaitForCue",
  { args: { ms: Schema.Number, run: Schema.Number, step: Schema.Number } },
  ({ ms, run, step }) =>
    Effect.sleep(Duration.millis(ms)).pipe(Effect.as(FreezePaintMessage.CompletedWaitForCue({ run, step })))
)

const finishArt = (text: Text) =>
  FinishToyArt.make({ pictureId: appPictureId(Game), name: text.strings.apps[Game].name }).pipe(
    Command.match({
      onSuccess: ({ image, droppedOldest }) => FreezePaintMessage.SucceededFinishToyArt({ image, droppedOldest }),
      onFailure: () => FreezePaintMessage.FailedFinishToyArt()
    })
  )

type FreezeCommand =
  | ReturnType<typeof SpeakWords.make>
  | ReturnType<typeof PlayFreezeMusic.make>
  | ReturnType<typeof HushFreezeMusic.make>
  | ReturnType<typeof PlayFreezeSparkle.make>
  | ReturnType<typeof WaitForCue.make>
  | MarkGameProgressCommand
  | ReturnType<typeof finishArt>

const cueCommands = (sound: boolean, cue: FreezeCue, ms: number, run: number, step: number): Array<FreezeCommand> => [
  ...(sound
    ? [cue === "freeze" ? HushFreezeMusic.make() : PlayFreezeMusic.make({ mode: cue === "slow" ? "slow" : "lively" })]
    : []),
  WaitForCue.make({ ms, run, step })
]

const boardMessage = (event: FreezeBoardEvent): FreezePaintMessage => {
  switch (event._tag) {
    case "Painted":
      return FreezePaintMessage.PaintedBoard()
    case "Slipped":
      return FreezePaintMessage.SlippedBoard()
    case "Rushed":
      return FreezePaintMessage.RushedBoard()
    case "Strayed":
      return FreezePaintMessage.StrayedBoard()
    default:
      return FreezePaintMessage.ChangedBoard({ strokes: event.strokes })
  }
}

interface Painting {
  readonly model: FreezePaintModel
  readonly commands: Array<FreezeCommand>
}

const startPainting = (model: FreezePaintModel, saved: ReadonlyArray<ProgressMark>, sound: boolean): Painting => {
  const session = startSession(model, saved, ladder)
  const level = session.level
  const seed = nextSeed(model.seed)
  const run = model.run + 1
  const plan = planCue(levelAt(levels, level), 0, seed)
  return {
    model: {
      ...model,
      phase: "playing",
      ...session,
      run,
      seed,
      step: 0,
      cue: plan.cue,
      patches: levelHasBlue(levelAt(levels, level)),
      painted: 0,
      slips: 0,
      frozen: 0,
      freezes: 0,
      feedback: null,
      bumped: false,
      colorsOpen: false,
      finished: null,
      notice: null
    },
    commands: cueCommands(sound, plan.cue, plan.ms, run, 0)
  }
}

export const FreezePaintPage = Html.component({
  name: "FreezePaintPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: FreezePaintModel,
  message: FreezePaintMessage,
  queries: {
    hostFeatures: { query: GetHostFeatures, args: () => ({}) },
    progress: { query: ListGameProgress, args: () => ({ game: Game }) },
    voice: { query: HasVoice, args: ({ props }) => ({ language: props.preferences.language }) }
  },
  restore: (model) => ({
    ...model,
    phase: model.phase === "playing" ? "ready" : model.phase,
    cue: null,
    colorsOpen: false
  })
})
  .make({
    init: ($) =>
      $.set({
        phase: "ready",
        ...newLevelSession,
        run: 0,
        seed: 0,
        step: 0,
        cue: null,
        patches: false,
        painted: 0,
        slips: 0,
        frozen: 0,
        freezes: 0,
        sparkles: 0,
        feedback: null,
        bumped: false,
        ink: startInk($.props.preferences.ink),
        colorsOpen: false,
        strokes: 0,
        startOverOpen: false,
        finished: null,
        notice: null
      }).run(rollSeed(FreezePaintMessage.CompletedRollSeed)),
    update: {
      CompletedRollSeed: ($, { seed }) => $.evolve({ seed }),
      PickedAge: ($, { band }) => $.evolve(pickAge(band, savedMarks($.queries.progress), ladder)),
      ClickedStart: ($) => {
        const painting = startPainting($.model, savedMarks($.queries.progress), $.props.preferences.sound)
        return $.set(painting.model).run(...painting.commands)
      },
      ClickedPlayAgain: ($) => {
        const painting = startPainting($.model, savedMarks($.queries.progress), $.props.preferences.sound)
        return $.set(painting.model).run(...painting.commands)
      },
      ClickedSpeak: ($) => {
        const text = textFor($.props.preferences.language)
        const line =
          $.model.phase === "playing" && $.model.cue !== null
            ? cueLine(text, $.model.cue)
            : $.model.phase === "finished"
              ? $.model.frozen > 0
                ? plural(text, strings(text).praise, $.model.frozen)
                : strings(text).painted
              : strings(text).ready
        return $.run(
          SpeakWords.make({
            delay: Duration.millis(config.speakDelayMs),
            words: line,
            language: $.props.preferences.language
          })
        )
      },
      CompletedWaitForCue: ($, { run, step }) => {
        if ($.model.phase !== "playing" || run !== $.model.run || step !== $.model.step || $.model.cue === null) {
          return $.model
        }
        const text = textFor($.props.preferences.language)
        const sound = $.props.preferences.sound
        const outcome = judgeCue($.model.cue, { painted: $.model.painted, slips: $.model.slips }, config.allowedSlips)
        const climbed = finishRound($.model, savedMarks($.queries.progress), CueOutcomes[outcome], ladder)
        const stepped = climbed.session
        const { freezes, frozen, clean, finished } = tallyCue($.model, step, outcome, config.freezes)
        const commands: Array<FreezeCommand> = [...markLevelUp(Game, climbed)]
        if (clean && sound) {
          commands.push(PlayFreezeSparkle.make())
        }
        const base = {
          ...stepped,
          freezes,
          frozen,
          sparkles: $.model.sparkles + (clean ? 1 : 0),
          feedback: clean ? ("frozen" as const) : null,
          bumped: climbed.move !== "stay",
          patches: $.model.patches || levelHasBlue(levelAt(levels, stepped.level)),
          painted: 0,
          slips: 0
        }
        if (finished) {
          commands.push(...(sound ? [HushFreezeMusic.make()] : []), finishArt(text))
          return $.evolve({ ...base, phase: "finished", cue: null }).run(...commands)
        }
        const next = planCue(levelAt(levels, stepped.level), step + 1, $.model.seed)
        commands.push(...cueCommands(sound, next.cue, next.ms, run, step + 1))
        return $.evolve({ ...base, step: step + 1, cue: next.cue }).run(...commands)
      },
      PaintedBoard: ($) =>
        $.evolve({
          painted: (count) => count + 1,
          feedback: $.model.feedback === "frozen" ? null : $.model.feedback
        }),
      SlippedBoard: ($) =>
        $.model.phase === "playing" ? $.evolve({ slips: (count) => count + 1, feedback: "slipped" }) : $.model,
      RushedBoard: ($) =>
        $.model.phase === "playing" ? $.evolve({ slips: (count) => count + 1, feedback: "rushed" }) : $.model,
      StrayedBoard: ($) =>
        $.model.phase === "playing" ? $.evolve({ slips: (count) => count + 1, feedback: "strayed" }) : $.model,
      ChangedBoard: ($, { strokes }) => $.evolve({ strokes }),
      PickedCrayon: ($, { ink }) => $.evolve({ ink, colorsOpen: false }),
      OpenedColors: ($) => $.evolve({ colorsOpen: true }),
      ClosedColors: ($) => $.evolve({ colorsOpen: false }),
      ClickedUndo: ($) => $.run(UndoToy.make()),
      ClickedStartOver: ($) => $.evolve({ startOverOpen: true }),
      RequestedCloseStartOver: ($) => $.evolve({ startOverOpen: false }),
      ClickedConfirmStartOver: ($) =>
        $.evolve({ startOverOpen: false, phase: "ready", cue: null, finished: null, notice: null, feedback: null }).run(
          ClearToy.make(),
          ...($.props.preferences.sound ? [HushFreezeMusic.make()] : [])
        ),
      ClickedDone: ($) =>
        $.model.strokes === 0
          ? $.model
          : $.evolve({ phase: "finished", cue: null }).run(
              ...($.props.preferences.sound ? [HushFreezeMusic.make()] : []),
              finishArt(textFor($.props.preferences.language))
            ),
      SucceededFinishToyArt: ($, { image, droppedOldest }) => {
        const text = textFor($.props.preferences.language)
        return $.evolve({
          phase: "finished",
          finished: image,
          notice: droppedOldest ? text.strings.ui.galleryFull : null
        }).run(Celebrate.make())
      },
      FailedFinishToyArt: ($) =>
        $.evolve({ phase: "finished", notice: textFor($.props.preferences.language).strings.ui.saveUnavailable }),
      ClickedSaveArt: ($) =>
        $.run(
          SaveToyArt.make({ name: textFor($.props.preferences.language).strings.apps[Game].name }).pipe(
            Command.match({
              onSuccess: () => FreezePaintMessage.SucceededSaveToyArt(),
              onFailure: (error) => FreezePaintMessage.FailedSaveToyArt({ reason: error.reason })
            })
          )
        ),
      SucceededSaveToyArt: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
      FailedSaveToyArt: ($, { reason }) =>
        $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
      ClickedPrintArt: ($) =>
        $.model.finished === null ? $.model : $.run(PrintImage.make({ image: $.model.finished })),
      ClickedNewPainting: ($) =>
        $.evolve({ phase: "ready", cue: null, finished: null, notice: null, feedback: null }).run(ClearToy.make())
    },
    view: (h, model) => {
      const text = textFor(h.props.preferences.language)
      const lines = strings(text)
      const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
      const voice = h.props.preferences.sound && AsyncResult.getOrElse(h.queries.voice, () => false)
      const saved = savedMarks(h.queries.progress)
      const band = sessionBand(model, saved, ladder)
      const level = sessionLevel(model, saved, ladder)
      const rules = levelAt(levels, level)
      const playing = model.phase === "playing"
      const finished = model.phase === "finished"
      const settings: FreezeSettings = {
        ink: model.ink,
        cue: playing ? model.cue : null,
        patches: model.phase === "ready" ? levelHasBlue(rules) : model.patches,
        seed: model.seed,
        sparkles: model.sparkles,
        graceMs: rules.graceMs
      }
      const progressLabel = fill(lines.round, {
        done: Math.min(model.freezes + 1, config.freezes),
        total: config.freezes
      })
      const levelLabel = fill(lines.level, { level })
      const praise = model.frozen > 0 ? plural(text, lines.praise, model.frozen) : lines.painted
      const speak =
        voice && h.props.preferences.voice
          ? { label: lines.speakAgain, message: FreezePaintMessage.ClickedSpeak() }
          : undefined
      const progress = RoundDots(h, {
        look: "checks",
        done: playing ? model.freezes : 0,
        total: config.freezes,
        label: progressLabel
      })
      return h.main.children(
        PadLayout(h, {
          header: [
            h.div.class("flex items-center gap-2 min-w-0").children(
              h.div.class("flex-1 min-w-0 [&_h1]:truncate").children(
                GameHeader(h, {
                  text,
                  title: text.strings.apps[Game].name
                })
              ),
              model.phase !== "ready" &&
                h.div.class("hidden tall:flex").children(
                  LevelMeter(h, {
                    look: "badge",
                    level,
                    icon: "snowflake",
                    caption: String(level),
                    label: levelLabel,
                    bumped: model.bumped
                  })
                )
            )
          ],
          stage: [
            ToyStage(h, {
              surface: [
                h.div
                  .class(toySurface)
                  .attrs({ role: "img", "aria-label": lines.board })
                  .onMount(AttachFreezeBoard({ settings }).pipe(Mount.map(boardMessage)))
              ],
              overlay: [
                model.phase === "ready" &&
                  RhythmReadyCard(h, {
                    icon: "snowflake",
                    line: lines.ready,
                    startLabel: lines.start,
                    onStart: FreezePaintMessage.ClickedStart(),
                    band,
                    bandLabel: (value) => fill(lines.ages, { band: value }),
                    agePick: lines.agePick,
                    onAge: (picked) => FreezePaintMessage.PickedAge({ band: picked }),
                    together: lines.together,
                    speak
                  }),
                playing &&
                  model.cue !== null &&
                  CueBadge(h, { cue: model.cue, step: model.step, label: cueLine(text, model.cue), speak }),
                playing && model.feedback !== null && ToyHint(h, feedbackLine(text, model.feedback), "bottom"),
                model.notice !== null && !finished && ToyNotice(h, model.notice)
              ]
            })
          ],
          side: finished
            ? FinishedSide(h, { model, praise, speak, features, text })
            : PlaySide(h, { model, level, levelLabel, progress, text }),
          dock: finished ? undefined : PlayDock(h, model, progress, text)
        }),
        PadDrawerSheet(
          h,
          {
            open: model.colorsOpen && !finished,
            title: text.strings.ui.crayons,
            onClose: FreezePaintMessage.ClosedColors(),
            children: [
              DrawerSwatches(h, { ink: model.ink, onPick: (ink) => FreezePaintMessage.PickedCrayon({ ink }) }, text)
            ]
          },
          text
        ),
        StartOverDialog(
          h,
          {
            open: model.startOverOpen,
            body: lines.startOverBody,
            onOpen: FreezePaintMessage.ClickedStartOver(),
            onClose: FreezePaintMessage.RequestedCloseStartOver(),
            onConfirm: FreezePaintMessage.ClickedConfirmStartOver()
          },
          text
        )
      )
    }
  })
  .pipe(
    Component.provide(
      Layer.mergeAll(
        PaintToyLayer,
        GameProgressLayer,
        Layer.mergeAll(PlayFreezeMusic.layer, HushFreezeMusic.layer, PlayFreezeSparkle.layer).pipe(
          Layer.provide(FreezePaintMusic.layer)
        )
      )
    )
  )
