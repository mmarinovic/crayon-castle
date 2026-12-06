import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Celebrate } from "../../commands/celebrate.ts"
import { GameProgressLayer, markLevel, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import type { Cue } from "../../commands/play-cue.ts"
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
import { MazeTrails } from "../../constants/maze.ts"
import { Preferences } from "../../domain/preferences.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import type { FinishedRound } from "../../engine/level-session.ts"
import { cellCenter, dragTrail, isMazeDone, makeMaze, pressTrail, trailTip } from "../../engine/maze.ts"
import type { MazePoint } from "../../engine/maze.ts"
import { nextSeed } from "../../engine/random.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"
import { MazeBoard } from "./components/maze-board.ts"
import { MazeEvents, MazeMessage, MazeModel } from "./maze-message.ts"

const Game = "maze" as const
const config = AppConfig.maze
const ladder = config.ladder

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(MazeMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = {
  trail: [],
  pressing: false,
  last: null,
  mistakes: 0,
  knocks: 0,
  knocked: false,
  pressBumped: false,
  oops: 0,
  missed: false,
  solved: false
} as const

const strings = (text: Text) => text.strings.games[Game]

const inkOf = (seed: number): string => MazeTrails[seed % MazeTrails.length] ?? MazeTrails[0]

interface Drawn {
  readonly fields: Partial<MazeModel>
  readonly cue: Cue | null
  readonly played: FinishedRound | null
  readonly next: number | null
  readonly finished: boolean
}

const drawTo = (
  model: MazeModel,
  saved: ReadonlyArray<ProgressMark>,
  trail: ReadonlyArray<number>,
  bumped: boolean,
  point: MazePoint
): Drawn => {
  const maze = makeMaze(sessionLevel(model, saved, ladder), model.seed)
  const knock = bumped && !model.knocked
  const mistakes = knock && !model.pressBumped ? model.mistakes + 1 : model.mistakes
  if (!isMazeDone(maze, trail)) {
    return {
      fields: {
        trail,
        pressing: true,
        last: point,
        missed: false,
        knocked: bumped,
        knocks: knock ? model.knocks + 1 : model.knocks,
        pressBumped: model.pressBumped || bumped,
        mistakes
      },
      cue: knock ? "blip" : null,
      played: null,
      next: null,
      finished: false
    }
  }
  const played = finishRound(model, saved, judgeRound(mistakes, ladder), ladder)
  const up = played.move === "up"
  const next = model.round + 1
  const finished = next >= config.roundsPerSession
  return {
    fields: {
      ...played.session,
      trail,
      pressing: false,
      last: null,
      missed: false,
      knocked: false,
      mistakes,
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

export const MazePageNoDeps = Html.component({
  name: "MazePage",
  props: Schema.Struct({ preferences: Preferences }),
  model: MazeModel,
  message: MazeMessage,
  events: MazeEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, pressing: false, last: null, knocked: false, missed: false, bumped: false })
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
    }).run(rollSeed(MazeMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(MazeEvents.RequestedBack()),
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
      const maze = makeMaze(sessionLevel($.model, savedMarks($.queries.progress), ladder), $.model.seed)
      const trail = pressTrail(maze, $.model.trail, point)
      if (trail === null) {
        return $.evolve({ pressing: false, last: null, missed: true, oops: $.model.oops + 1 })
      }
      return $.evolve({ trail, pressing: true, last: point, missed: false, knocked: false, pressBumped: false })
    },
    MovedPointer: ($, point) => {
      if (!$.model.pressing || $.model.solved || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const maze = makeMaze(sessionLevel($.model, saved, ladder), $.model.seed)
      const step = dragTrail(maze, $.model.trail, $.model.last ?? point, point)
      const bumped = step._tag === "Bumped"
      const drawn = drawTo(
        $.model,
        saved,
        step.trail,
        bumped,
        bumped ? cellCenter(maze, trailTip(maze, step.trail)) : point
      )
      const cued = $.evolve(drawn.fields).run(
        ...(drawn.played === null ? [] : markLevelUp(Game, drawn.played)),
        ...cueIf($.props.preferences.sound, drawn.cue)
      )
      return drawn.finished
        ? cued.run(Celebrate.make({}))
        : drawn.next === null
          ? cued
          : cued.run(WaitBeforeNextRound.make({ round: drawn.next }))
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
    const maze = makeMaze(level, model.seed)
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
        toggle: MazeMessage.ToggledAge(),
        pick: (band) => MazeMessage.PickedAge({ band })
      })
    ]
    const stage = loading
      ? []
      : [
          h.div
            .key(`maze-${model.seed}`)
            .class("grid place-items-center size-full @container-size")
            .children(
              MazeBoard(h, {
                maze,
                trail: model.trail,
                ink: inkOf(model.seed),
                pressing: model.pressing,
                done: model.solved,
                knock: model.knocked ? model.knocks : null,
                label: model.solved ? s.solved : s.board,
                press: (point) => MazeMessage.PressedBoard(point),
                move: (point) => MazeMessage.MovedPointer(point),
                release: MazeMessage.ReleasedBoard()
              })
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: [
                h.span
                  .key("maze")
                  .class("block size-16 motion-safe:animate-bounce narrow:size-12")
                  .children(Icon(h, "maze", "size-full"))
              ],
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: MazeMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: MazeMessage.ClickedBack(),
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
        : model.knocked
          ? Bubble(h, { key: `wall-${model.knocks}`, tone: "bg-blush", icon: "maze", children: [s.wall] })
          : Bubble(h, {
              key: model.trail.length === 0 ? "start" : "going",
              tone: "bg-butter",
              icon: "pen",
              children: [model.trail.length === 0 ? s.start : s.going]
            })
    const side = [
      bubble,
      RoundDots(h, {
        look: "checks",
        done: model.round,
        total: config.roundsPerSession,
        label: fill(s.rounds, { done: model.round, total: config.roundsPerSession })
      })
    ]
    return PanelLayout(h, { header, stage, side, aspect: maze.columns / maze.rows })
  }
})

export const MazePage = MazePageNoDeps.pipe(Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer)))
