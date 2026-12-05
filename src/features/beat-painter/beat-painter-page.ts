import { Command, Component, Mount } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Layer, Schema, Duration } from "effect"
import { AsyncResult } from "effect/reactivity"
import { GameProgressLayer, markLevelUp } from "../../commands/mark-game-progress.ts"
import type { MarkGameProgressCommand } from "../../commands/mark-game-progress.ts"
import { ClearToy, FinishToyArt, PaintToyLayer, SaveToyArt, UndoToy } from "../../commands/paint-toys.ts"
import { PrintImage } from "../../commands/print-image.ts"
import { AppConfig } from "../../config.ts"
import { Preferences } from "../../domain/preferences.ts"
import { beatMoment, judgePhrase, phraseFeedback, phraseResult, tapWindow } from "../../engine/beat-painter.ts"
import {
  finishRound,
  newLevelSession,
  pickAge,
  sessionBand,
  sessionLevel,
  startSession
} from "../../engine/level-session.ts"
import { levelAt } from "../../engine/staircase.ts"
import { fill, plural, saveNotice, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { GetHostFeatures, NoHostFeatures } from "../../queries/get-host-features.ts"
import { HasVoice } from "../../queries/has-voice.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { BeatPainterMusic } from "../../services/beat-painter-music.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import { ToyNotice, ToyStage, toySurface } from "../../components/game-kit/toy-stage.ts"
import {
  DrawerSwatches,
  PadDrawerSheet,
  PadLayout,
  StartOverDialog,
  startInk
} from "../../components/game-kit/pad-kit.ts"
import { BeatPainterMessage, BeatPainterModel } from "./beat-painter-message.ts"
import { BeatHeader, FinishedSide, PaintingDock, PaintingSide, feedbackLine } from "./components/beat-panels.ts"
import type { BeatView } from "./components/beat-panels.ts"
import { AttachBeatBoard } from "./components/attach-beat-board.ts"
import type { BeatSettings } from "./components/attach-beat-board.ts"
import type { BeatBoardEvent } from "../../board/beat-board.ts"
import { PromptHint, RhythmReadyCard } from "../../components/game-kit/rhythm-kit.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { appPictureId } from "../../domain/gallery.ts"

const Game = "beat-painter" as const
const config = AppConfig.beatPainter
const ladder = config.ladder

const finishArt = (text: Text) =>
  FinishToyArt.make({ pictureId: appPictureId(Game), name: text.strings.apps[Game].name }).pipe(
    Command.match({
      onSuccess: ({ image, droppedOldest }) => BeatPainterMessage.SucceededFinishToyArt({ image, droppedOldest }),
      onFailure: () => BeatPainterMessage.FailedFinishToyArt()
    })
  )

type BeatCommand =
  | ReturnType<typeof SpeakWords.make>
  | MarkGameProgressCommand
  | ReturnType<typeof finishArt>
  | ReturnType<typeof Celebrate.make>

const strings = (text: Text) => text.strings.games[Game]

const toMessage = (event: BeatBoardEvent): BeatPainterMessage =>
  event._tag === "Beat"
    ? BeatPainterMessage.BeatBoard({ index: event.index })
    : event._tag === "Tapped"
      ? BeatPainterMessage.TappedBoard({ kind: event.kind })
      : BeatPainterMessage.ChangedBoard({ strokes: event.strokes })

const freshSong = {
  phase: "playing",
  blooms: 0,
  phraseBlooms: 0,
  phraseDots: 0,
  phrases: 0,
  feedback: "listen",
  bumped: false,
  colorsOpen: false,
  notice: null,
  finished: null
} as const

export const BeatPainterPage = Html.component({
  name: "BeatPainterPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: BeatPainterModel,
  message: BeatPainterMessage,
  queries: {
    hostFeatures: { query: GetHostFeatures, args: () => ({}) },
    progress: { query: ListGameProgress, args: () => ({ game: Game }) },
    voice: { query: HasVoice, args: ({ props }) => ({ language: props.preferences.language }) }
  },
  restore: (model) => ({ ...model, phase: model.phase === "playing" ? "ready" : model.phase, colorsOpen: false })
})
  .make({
    init: ($) => ({
      phase: "ready",
      ...newLevelSession,
      song: 0,
      blooms: 0,
      phraseBlooms: 0,
      phraseDots: 0,
      phrases: 0,
      feedback: null,
      bumped: false,
      ink: startInk($.props.preferences.ink),
      colorsOpen: false,
      strokes: 0,
      startOverOpen: false,
      finished: null,
      notice: null
    }),
    update: {
      PickedAge: ($, { band }) => $.evolve(pickAge(band, savedMarks($.queries.progress), ladder)),
      ClickedStart: ($) =>
        $.evolve({
          ...freshSong,
          ...startSession($.model, savedMarks($.queries.progress), ladder),
          song: (song) => song + 1
        }),
      ClickedSpeak: ($) => {
        const text = textFor($.props.preferences.language)
        const line =
          $.model.phase === "ready"
            ? strings(text).spokenStart
            : $.model.phase === "finished"
              ? $.model.blooms > 0
                ? plural(text, strings(text).praise, $.model.blooms)
                : strings(text).painted
              : feedbackLine(text, $.model.feedback)
        return $.run(
          SpeakWords.make({
            delay: Duration.millis(config.speakDelayMs),
            words: line,
            language: $.props.preferences.language
          })
        )
      },
      BeatBoard: ($, { index }) => {
        const moment = beatMoment(index, config.countIn, config.beatsPerPhrase)
        if ($.model.phase !== "playing" || moment === "countIn" || moment === "inPhrase") {
          return $.model
        }
        if (moment === "first") {
          return $.evolve({ feedback: $.model.blooms + $.model.phraseDots > 0 ? null : "tap" })
        }
        const text = textFor($.props.preferences.language)
        const saved = savedMarks($.queries.progress)
        const level = sessionLevel($.model, saved, ladder)
        const outcome = judgePhrase(
          { blooms: $.model.phraseBlooms, dots: $.model.phraseDots },
          config.beatsPerPhrase,
          config.phrase
        )
        const climbed = finishRound($.model, saved, phraseResult(outcome), ladder)
        const stepped = climbed.session
        const phrases = $.model.phrases + 1
        const done = phrases >= config.phrases
        const before = levelAt(config.levels, level).bpm
        const after = levelAt(config.levels, stepped.level).bpm
        const feedback = phraseFeedback(outcome, climbed.move, before, after)
        const commands: Array<BeatCommand> = [...markLevelUp(Game, climbed)]
        if (done) {
          commands.push(finishArt(text))
        }
        return $.evolve({
          ...stepped,
          phrases,
          phraseBlooms: 0,
          phraseDots: 0,
          feedback,
          bumped: climbed.move !== "stay",
          phase: done ? "finished" : "playing"
        }).run(...commands)
      },
      TappedBoard: ($, { kind }) =>
        $.model.phase !== "playing"
          ? $.model
          : $.evolve({
              blooms: (count) => (kind === "bloom" ? count + 1 : count),
              phraseBlooms: (count) => (kind === "bloom" ? count + 1 : count),
              phraseDots: (count) => (kind === "dot" ? count + 1 : count),
              feedback: $.model.feedback === "tap" || $.model.feedback === "quiet" ? null : $.model.feedback
            }),
      ChangedBoard: ($, { strokes }) => $.evolve({ strokes }),
      PickedCrayon: ($, { ink }) => $.evolve({ ink, colorsOpen: false }),
      OpenedColors: ($) => $.evolve({ colorsOpen: true }),
      ClosedColors: ($) => $.evolve({ colorsOpen: false }),
      ClickedUndo: ($) => $.run(UndoToy.make()),
      ClickedStartOver: ($) => $.evolve({ startOverOpen: true }),
      RequestedCloseStartOver: ($) => $.evolve({ startOverOpen: false }),
      ClickedConfirmStartOver: ($) =>
        $.evolve({ startOverOpen: false, phase: "ready", finished: null, notice: null, feedback: null }).run(
          ClearToy.make()
        ),
      ClickedDone: ($) =>
        $.model.strokes === 0
          ? $.model
          : $.evolve({ phase: "finished" }).run(finishArt(textFor($.props.preferences.language))),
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
              onSuccess: () => BeatPainterMessage.SucceededSaveToyArt(),
              onFailure: (error) => BeatPainterMessage.FailedSaveToyArt({ reason: error.reason })
            })
          )
        ),
      SucceededSaveToyArt: ($) => $.evolve({ notice: textFor($.props.preferences.language).strings.ui.saved }),
      FailedSaveToyArt: ($, { reason }) =>
        $.evolve({ notice: saveNotice(textFor($.props.preferences.language), reason) }),
      ClickedPrintArt: ($) =>
        $.model.finished === null ? $.model : $.run(PrintImage.make({ image: $.model.finished })),
      ClickedNewPainting: ($) =>
        $.evolve({ phase: "ready", finished: null, notice: null, feedback: null }).run(ClearToy.make()),
      ClickedAnotherSong: ($) => {
        return $.evolve({
          ...freshSong,
          level: sessionLevel($.model, savedMarks($.queries.progress), ladder),
          song: (song) => song + 1
        })
      }
    },
    view: (h, model) => {
      const text = textFor(h.props.preferences.language)
      const lines = strings(text)
      const features = AsyncResult.getOrElse(h.queries.hostFeatures, () => NoHostFeatures)
      const voice = h.props.preferences.sound && AsyncResult.getOrElse(h.queries.voice, () => false)
      const saved = savedMarks(h.queries.progress)
      const band = sessionBand(model, saved, ladder)
      const level = sessionLevel(model, saved, ladder)
      const beat = levelAt(config.levels, level)
      const playing = model.phase === "playing"
      const finished = model.phase === "finished"
      const settings: BeatSettings = {
        ink: model.ink,
        bpm: beat.bpm,
        window: tapWindow(beat, config.maxWindowShare),
        song: model.song,
        playing,
        sound: h.props.preferences.sound
      }
      const view: BeatView = { model, level, bpm: beat.bpm, text }
      const speak =
        voice && h.props.preferences.voice
          ? { label: lines.speakAgain, message: BeatPainterMessage.ClickedSpeak() }
          : undefined
      return h.main.children(
        PadLayout(h, {
          header: [BeatHeader(h, view)],
          stage: [
            ToyStage(h, {
              surface: [
                h.div
                  .class(toySurface, "cursor-pointer")
                  .attrs({ role: "img", "aria-label": lines.board })
                  .onMount(AttachBeatBoard({ settings }).pipe(Mount.map(toMessage)))
              ],
              overlay: [
                model.phase === "ready" &&
                  RhythmReadyCard(h, {
                    icon: "drum",
                    line: lines.intro,
                    startLabel: lines.start,
                    onStart: BeatPainterMessage.ClickedStart(),
                    band,
                    bandLabel: (value) => fill(lines.ages, { band: value }),
                    agePick: lines.agePick,
                    onAge: (picked) => BeatPainterMessage.PickedAge({ band: picked }),
                    together: lines.together,
                    speak
                  }),
                playing &&
                  model.feedback !== null &&
                  PromptHint(h, { text: feedbackLine(text, model.feedback), speak }),
                model.notice !== null && !finished && ToyNotice(h, model.notice)
              ]
            })
          ],
          side: finished
            ? FinishedSide(h, view, { save: features.canSave, print: features.canPrint }, speak)
            : PaintingSide(h, view),
          dock: finished ? undefined : [PaintingDock(h, model, text)]
        }),
        PadDrawerSheet(
          h,
          {
            open: model.colorsOpen && !finished,
            title: text.strings.ui.crayons,
            onClose: BeatPainterMessage.ClosedColors(),
            children: [
              DrawerSwatches(h, { ink: model.ink, onPick: (ink) => BeatPainterMessage.PickedCrayon({ ink }) }, text)
            ]
          },
          text
        ),
        StartOverDialog(
          h,
          {
            open: model.startOverOpen,
            body: lines.startOverBody,
            onOpen: BeatPainterMessage.ClickedStartOver(),
            onClose: BeatPainterMessage.RequestedCloseStartOver(),
            onConfirm: BeatPainterMessage.ClickedConfirmStartOver()
          },
          text
        )
      )
    }
  })
  .pipe(Component.provide(Layer.mergeAll(PaintToyLayer, GameProgressLayer, BeatPainterMusic.layer)))
