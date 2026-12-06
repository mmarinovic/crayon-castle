import { Command, Component, UiSchema } from "@effect/ui"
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
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import { Bubble, PanelButton } from "../../components/game-kit/brain-kit.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { AppConfig } from "../../config.ts"
import { Preferences } from "../../domain/preferences.ts"
import { isSceneDone, makeLineScene, startsNear } from "../../engine/line-pictures.ts"
import { isStrokeDone, traceMove } from "../../engine/trace-letters.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import type { FinishedRound } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { nextSeed } from "../../engine/random.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"
import { LineBoard } from "./components/line-board.ts"

const Game = "line-pictures" as const
const config = AppConfig.linePictures
const ladder = config.ladder

const LinePicturesMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PressedBoard: { x: Schema.Number, y: Schema.Number },
  MovedPointer: { x: Schema.Number, y: Schema.Number },
  ReleasedBoard: {},
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
type LinePicturesMessage = typeof LinePicturesMessage.Type

export const LinePicturesEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const LinePicturesModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  stroke: Schema.Number,
  progress: Schema.Number,
  pressing: Schema.Boolean,
  last: Schema.NullOr(Schema.Struct({ x: Schema.Number, y: Schema.Number })),
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.Boolean,
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
type LinePicturesModel = typeof LinePicturesModel.Type

const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(LinePicturesMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = {
  stroke: 0,
  progress: 0,
  pressing: false,
  last: null,
  mistakes: 0,
  oops: 0,
  missed: false,
  solved: false
} as const

const strings = (text: Text) => text.strings.games[Game]

interface Point {
  readonly x: number
  readonly y: number
}

interface Traced {
  readonly fields: Partial<LinePicturesModel>
  readonly cue: "pop" | "fanfare" | null
  readonly played: FinishedRound | null
  readonly next: number | null
  readonly finished: boolean
}

const trace = (
  model: LinePicturesModel,
  saved: ReadonlyArray<ProgressMark>,
  point: Point,
  from: Point | null
): Traced => {
  const scene = makeLineScene(sessionLevel(model, saved, ladder), model.seed)
  const current = scene[model.stroke]
  if (current === undefined) {
    return { fields: { last: point }, cue: null, played: null, next: null, finished: false }
  }
  const progress = traceMove(current.points, model.progress, from, point, config)
  if (!isStrokeDone(current.points, progress, config.finishSlack)) {
    return {
      fields: { pressing: true, progress, last: point, missed: false },
      cue: null,
      played: null,
      next: null,
      finished: false
    }
  }
  const stroke = model.stroke + 1
  if (!isSceneDone(scene, stroke)) {
    return {
      fields: { stroke, progress: 0, pressing: false, last: null, missed: false },
      cue: "pop",
      played: null,
      next: null,
      finished: false
    }
  }
  const played = finishRound(model, saved, judgeRound(model.mistakes, ladder), ladder)
  const up = played.move === "up"
  const next = model.round + 1
  const finished = next >= config.roundsPerSession
  return {
    fields: {
      ...played.session,
      stroke,
      progress: 0,
      pressing: false,
      last: null,
      missed: false,
      solved: true,
      round: next,
      finished,
      bumped: up
    },
    cue: finished || up ? "fanfare" : "pop",
    played,
    next,
    finished
  }
}

export const LinePicturesPageNoDeps = Html.component({
  name: "LinePicturesPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: LinePicturesModel,
  message: LinePicturesMessage,
  events: LinePicturesEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, pressing: false, last: null, missed: false, bumped: false })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      seed: 0,
      round: 0,
      finished: false,
      ageOpen: false,
      bumped: false,
      ...freshRound
    }).run(rollSeed(LinePicturesMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(LinePicturesEvents.RequestedBack()),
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
    PressedBoard: ($, point) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const current = makeLineScene(sessionLevel($.model, saved, ladder), $.model.seed)[$.model.stroke]
      if (current === undefined) {
        return $.model
      }
      if (!startsNear(current, $.model.progress, point)) {
        return $.evolve({
          pressing: false,
          last: null,
          missed: true,
          oops: $.model.oops + 1,
          mistakes: $.model.mistakes + 1
        }).run(...cueIf($.props.preferences.sound, "blip"))
      }
      const traced = trace($.model, saved, point, null)
      const cued = $.evolve(traced.fields).run(
        ...(traced.played === null ? [] : markLevelUp(Game, traced.played)),
        ...cueIf($.props.preferences.sound, traced.cue)
      )
      return traced.finished
        ? cued.run(Celebrate.make({}))
        : traced.next === null
          ? cued
          : cued.run(WaitBeforeNextRound.make({ round: traced.next }))
    },
    MovedPointer: ($, point) => {
      if (!$.model.pressing || $.model.solved || $.model.finished) {
        return $.model
      }
      const traced = trace($.model, savedMarks($.queries.progress), point, $.model.last)
      const cued = $.evolve(traced.fields).run(
        ...(traced.played === null ? [] : markLevelUp(Game, traced.played)),
        ...cueIf($.props.preferences.sound, traced.cue)
      )
      return traced.finished
        ? cued.run(Celebrate.make({}))
        : traced.next === null
          ? cued
          : cued.run(WaitBeforeNextRound.make({ round: traced.next }))
    },
    ReleasedBoard: ($) => ($.model.pressing ? $.evolve({ pressing: false, last: null }) : $.model),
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
    const scene = makeLineScene(level, model.seed)
    const current = scene[model.stroke]
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: s.intro, preferences: h.props.preferences }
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
        toggle: LinePicturesMessage.ToggledAge(),
        pick: (band) => LinePicturesMessage.PickedAge({ band })
      })
    ]
    const stage = loading
      ? []
      : [
          h.div
            .key(`board-${model.seed}`)
            .class("grid place-items-center size-full @container-size")
            .children(
              LineBoard(h, {
                scene,
                stroke: model.stroke,
                progress: model.progress,
                pressing: model.pressing,
                label: model.solved
                  ? s.solved
                  : current === undefined
                    ? s.board
                    : fill(s.trace, { thing: s.things[current.kind] }),
                press: (point) => LinePicturesMessage.PressedBoard(point),
                move: (point) => LinePicturesMessage.MovedPointer(point),
                release: LinePicturesMessage.ReleasedBoard()
              })
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: [
                h.span
                  .key("waves")
                  .class("block size-16 motion-safe:animate-bounce narrow:size-12")
                  .children(Icon(h, "waves", "size-full"))
              ],
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: LinePicturesMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: LinePicturesMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const bubble = model.solved
      ? Bubble(h, { key: "solved", tone: "bg-mint", icon: "sticker", children: [model.bumped ? s.levelUp : s.solved] })
      : model.missed
        ? Bubble(h, { key: `oops-${model.oops}`, tone: "bg-blush", icon: "hand", children: [s.oops] })
        : Bubble(h, {
            key: `tip-${model.stroke}`,
            tone: "bg-butter",
            icon: "pen",
            children: [current === undefined ? s.intro : s.tips[current.kind]]
          })
    const side = [
      bubble,
      RoundDots(h, {
        look: "checks",
        done: Math.min(model.stroke, scene.length),
        total: scene.length,
        label: fill(s.lines, { done: Math.min(model.stroke, scene.length), total: scene.length })
      }),
      RoundDots(h, {
        look: "checks",
        done: model.round,
        total: config.roundsPerSession,
        label: fill(s.rounds, { done: model.round, total: config.roundsPerSession })
      })
    ]
    return PanelLayout(h, { header, stage, side })
  }
})

export const LinePicturesPage = LinePicturesPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
