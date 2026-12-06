import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Celebrate } from "../../commands/celebrate.ts"
import { GameProgressLayer, markLevel, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { Bubble, PanelButton } from "../../components/game-kit/brain-kit.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { AppConfig } from "../../config.ts"
import { FinishPictures } from "../../constants/finish-picture.ts"
import type { FinishPicture } from "../../constants/finish-picture.ts"
import { Preferences } from "../../domain/preferences.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import {
  coverWith,
  coverageOf,
  extendStroke,
  finishLevel,
  isPictureDone,
  pictureFor,
  strayShare,
  targetSamples
} from "../../engine/finish-picture.ts"
import type { Point } from "../../engine/geometry.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { nextSeed } from "../../engine/random.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"
import { FinishBoard } from "./components/finish-board.ts"
import { FinishThePictureEvents, FinishThePictureMessage, FinishThePictureModel } from "./finish-the-picture-message.ts"

const Game = "finish-the-picture" as const
const config = AppConfig.finishPicture
const ladder = config.ladder

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(FinishThePictureMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = { strokes: [], covered: [], pressing: false, mistakes: 0, missed: false, solved: false } as const

const strings = (text: Text) => text.strings.games[Game]

export const currentPicture = (model: FinishThePictureModel, saved: ReadonlyArray<ProgressMark>): FinishPicture =>
  (model.solved ? FinishPictures.find((picture) => picture.id === model.recent.at(-1)) : undefined) ??
  pictureFor(sessionLevel(model, saved, ladder), model.seed, model.recent)

const coveredBy = (
  picture: FinishPicture,
  strokes: ReadonlyArray<ReadonlyArray<Point>>,
  tolerance: number
): ReadonlyArray<boolean> => {
  const samples = targetSamples(picture)
  return strokes.reduce<ReadonlyArray<boolean>>((covered, stroke) => coverWith(samples, covered, stroke, tolerance), [])
}

const inkCount = (strokes: ReadonlyArray<ReadonlyArray<Point>>): number =>
  strokes.reduce((total, stroke) => total + stroke.length, 0)

export const FinishThePicturePageNoDeps = Html.component({
  name: "FinishThePicturePage",
  props: Schema.Struct({ preferences: Preferences }),
  model: FinishThePictureModel,
  message: FinishThePictureMessage,
  events: FinishThePictureEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, pressing: false, missed: false, bumped: false })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      seed: 0,
      recent: [],
      round: 0,
      oops: 0,
      finished: false,
      ageOpen: false,
      bumped: false,
      ...freshRound
    }).run(rollSeed(FinishThePictureMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(FinishThePictureEvents.RequestedBack()),
    ToggledAge: ($) => $.evolve({ ageOpen: !$.model.ageOpen }),
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      return $.evolve({
        ...freshRound,
        ...session,
        seed: nextSeed($.model.seed),
        round: 0,
        finished: false,
        ageOpen: false,
        bumped: true
      }).run(markLevel(Game, session.level), ...cueIf($.props.preferences.sound, "pop"))
    },
    PressedBoard: ($, point) =>
      $.model.solved || $.model.finished
        ? $.model
        : $.evolve({ strokes: [...$.model.strokes, [point]], pressing: true, missed: false }),
    MovedPointer: ($, point) => {
      if (!$.model.pressing || $.model.solved || $.model.finished || inkCount($.model.strokes) > config.maxInkPoints) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const picture = currentPicture($.model, saved)
      const stroke = $.model.strokes.at(-1) ?? []
      const longer = extendStroke(stroke, point)
      if (longer.length === stroke.length) {
        return $.model
      }
      const strokes = [...$.model.strokes.slice(0, -1), longer]
      const covered = coverWith(
        targetSamples(picture),
        $.model.covered,
        longer.slice(Math.max(0, stroke.length - 1)),
        finishLevel(level).tolerance
      )
      if (!isPictureDone(covered)) {
        return $.evolve({ strokes, covered })
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        ...played.session,
        strokes,
        covered,
        pressing: false,
        solved: true,
        recent: [...$.model.recent, picture.id].slice(-config.rememberRecent),
        round: next,
        finished,
        bumped: up
      }).run(...markLevelUp(Game, played), ...cueIf($.props.preferences.sound, finished || up ? "fanfare" : "pop"))
      return finished ? step.run(Celebrate.make({})) : step.run(WaitBeforeNextRound.make({ round: next }))
    },
    ReleasedBoard: ($) => {
      if (!$.model.pressing) {
        return $.model
      }
      const picture = currentPicture($.model, savedMarks($.queries.progress))
      const stroke = $.model.strokes.at(-1) ?? []
      const tolerance = finishLevel(sessionLevel($.model, savedMarks($.queries.progress), ladder)).tolerance
      const stray = stroke.length > 3 && strayShare(targetSamples(picture), stroke, tolerance * config.strayReach)
      const missed = stray !== false && stray > config.strayShare
      if (!missed) {
        return $.evolve({ pressing: false })
      }
      const strokes = $.model.strokes.slice(0, -1)
      return $.evolve({
        pressing: false,
        strokes,
        covered: coveredBy(picture, strokes, tolerance),
        missed: true,
        oops: $.model.oops + 1,
        mistakes: $.model.mistakes + 1
      }).run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedUndo: ($) => {
      if ($.model.solved || $.model.strokes.length === 0) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const strokes = $.model.strokes.slice(0, -1)
      const tolerance = finishLevel(sessionLevel($.model, saved, ladder)).tolerance
      return $.evolve({ strokes, covered: coveredBy(currentPicture($.model, saved), strokes, tolerance) })
    },
    ClickedStartOver: ($) => ($.model.solved ? $.model : $.evolve({ strokes: [], covered: [], pressing: false })),
    CompletedWaitBeforeNextRound: ($, { round }) =>
      round !== $.model.round || $.model.finished || !$.model.solved
        ? $.model
        : $.evolve({ ...freshRound, seed: nextSeed($.model.seed), bumped: false }),
    ClickedAgain: ($) =>
      $.evolve({ ...freshRound, seed: nextSeed($.model.seed), round: 0, finished: false, bumped: false })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = strings(text)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const picture = currentPicture(model, saved)
    const name = s.pictures[picture.id]
    const drawn = Math.round(Math.min(1, coverageOf(model.covered) / config.coverage) * 100)
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: fill(s.ask, { name }), preferences: h.props.preferences }
          })
        ),
      LevelMeter(h, { look: "badge", level, label: fill(s.level, { level }), bumped: model.bumped }),
      AgeChip(h, {
        variant: "menu",
        look: "row",
        band: sessionBand(model, saved, ladder),
        open: model.ageOpen,
        label: s.age,
        groupLabel: s.pickAge,
        bandLabel: (band) => fill(s.ageBand, { band }),
        toggle: FinishThePictureMessage.ToggledAge(),
        pick: (band) => FinishThePictureMessage.PickedAge({ band })
      })
    ]
    const stage = loading
      ? []
      : [
          h.div
            .key(`board-${model.seed}`)
            .class("grid place-items-center size-full @container-size")
            .children(
              FinishBoard(h, {
                picture,
                guide: finishLevel(level),
                strokes: model.strokes,
                pressing: model.pressing,
                solved: model.solved,
                label: model.solved ? fill(s.solved, { name }) : fill(s.board, { name }),
                press: (point) => FinishThePictureMessage.PressedBoard(point),
                move: (point) => FinishThePictureMessage.MovedPointer(point),
                release: FinishThePictureMessage.ReleasedBoard()
              })
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: [
                h.span
                  .key("art")
                  .class("block size-16 motion-safe:animate-bounce narrow:size-12")
                  .children(Icon(h, "halfHeart", "size-full"))
              ],
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: FinishThePictureMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: FinishThePictureMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const side = [
      model.solved
        ? Bubble(h, {
            key: "solved",
            tone: "bg-mint",
            icon: "sticker",
            children: [model.bumped ? s.levelUp : fill(s.solved, { name })]
          })
        : model.missed
          ? Bubble(h, { key: `oops-${model.oops}`, tone: "bg-blush", icon: "halfHeart", children: [s.stray] })
          : Bubble(h, { key: `ask-${picture.id}`, tone: "bg-butter", icon: "pen", children: [fill(s.ask, { name })] }),
      h.div
        .key("drawn")
        .class("flex items-center gap-2")
        .attrs({ role: "img", "aria-label": fill(s.drawn, { percent: drawn }) })
        .children(
          Icon(h, "halfHeart", "size-7 flex-none"),
          h.span
            .class("relative flex-1 h-5 border-3 border-ink rounded-full bg-snow overflow-hidden")
            .children(
              h.span
                .class(
                  "absolute inset-y-0 left-0 bg-grape transition-[width] duration-300 motion-reduce:transition-none"
                )
                .style({ width: `${drawn}%` })
            )
        ),
      h.div
        .key("tools")
        .class("flex gap-2")
        .children(
          PanelButton(h, {
            icon: "undo",
            label: text.strings.ui.undo,
            message: FinishThePictureMessage.ClickedUndo(),
            disabled: model.solved || model.strokes.length === 0
          }),
          PanelButton(h, {
            icon: "trash",
            label: text.strings.ui.startOver,
            message: FinishThePictureMessage.ClickedStartOver(),
            disabled: model.solved || model.strokes.length === 0
          })
        ),
      RoundDots(h, {
        look: "checks",
        done: model.round,
        total: config.roundsPerSession,
        label: fill(s.rounds, { done: model.round, total: config.roundsPerSession })
      })
    ]
    return PanelLayout(h, { header, stage, side, aspect: 1 })
  }
})

export const FinishThePicturePage = FinishThePicturePageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
