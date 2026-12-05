import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { GameProgressLayer, markLevel, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Preferences } from "../../domain/preferences.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import {
  makeTowerPuzzle,
  matchesViews,
  paintColumn,
  sameColumns,
  snapMatches,
  stackAt
} from "../../engine/painted-towers.ts"
import type { TowerPuzzle } from "../../engine/painted-towers.ts"
import { fill, textFor } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { TowerSide } from "./components/tower-side.ts"
import { TowerStage } from "./components/tower-stage.ts"
import {
  Game,
  PaintedTowersEvents,
  PaintedTowersMessage,
  PaintedTowersModel,
  builtOf,
  config,
  strings
} from "./painted-towers-message.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { titleFit } from "../../styles/ui.ts"
import { nextSeed } from "../../engine/random.ts"
import type { ProgressMark } from "../../domain/progress.ts"

const ladder = config.ladder

const WaitForFold = Command.make("WaitForFold", { mode: "switch" }, () =>
  Effect.sleep(Duration.millis(config.foldDelayMs)).pipe(Effect.as(PaintedTowersMessage.CompletedWaitForFold()))
)

const WaitBeforeNextTower = Command.make(
  "WaitBeforeNextTower",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(PaintedTowersMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = {
  mistakes: 0,
  result: "none",
  turns: 0,
  dragTurns: 0,
  built: [],
  history: [],
  fresh: null,
  hint: false,
  shake: null,
  folding: false
} as const

const puzzleOf = (model: PaintedTowersModel, saved: ReadonlyArray<ProgressMark>): TowerPuzzle =>
  makeTowerPuzzle(sessionLevel(model, saved, ladder), model.round, model.seed)

const busyOf = (model: PaintedTowersModel): boolean => model.result === "solved" || model.finished || model.folding

const winFor = (model: PaintedTowersModel, saved: ReadonlyArray<ProgressMark>, sound: boolean, extra: number) => {
  const played = finishRound(model, saved, judgeRound(model.mistakes + extra, ladder), ladder)
  const round = model.round + 1
  const finished = round >= config.roundsPerSession
  const up = played.move === "up"
  return {
    fields: {
      ...played.session,
      result: "solved" as const,
      folding: false,
      hint: false,
      finished,
      bumped: up,
      mistakes: model.mistakes + extra
    },
    commands: [
      ...cueIf(sound, finished || up ? "fanfare" : "pop"),
      ...markLevelUp(Game, played),
      finished ? Celebrate.make({}) : WaitBeforeNextTower.make({ round: model.round })
    ]
  }
}

export const PaintedTowersPageNoDeps = Html.component({
  name: "PaintedTowersPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: PaintedTowersModel,
  message: PaintedTowersMessage,
  events: PaintedTowersEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({
    ...model,
    fresh: null,
    shake: null,
    bumped: false,
    folding: false,
    turns: model.turns + model.dragTurns,
    dragTurns: 0
  })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      seed: 0,
      round: 0,
      finished: false,
      ageOpen: false,
      bumped: false,
      tool: "red",
      snaps: 0,
      ...freshRound
    }).run(rollSeed(PaintedTowersMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(PaintedTowersEvents.RequestedBack()),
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
    ClickedSpinLeft: ($) =>
      busyOf($.model)
        ? $.model
        : $.evolve({ turns: $.model.turns - 1, result: "none" }).run(...cueIf($.props.preferences.sound, "blip")),
    ClickedSpinRight: ($) =>
      busyOf($.model)
        ? $.model
        : $.evolve({ turns: $.model.turns + 1, result: "none" }).run(...cueIf($.props.preferences.sound, "blip")),
    SpunTable: ($, { turns }) =>
      $.evolve({ dragTurns: turns, result: (result) => (result === "oops" ? "none" : result) }).run(
        ...cueIf($.props.preferences.sound, "blip")
      ),
    ClickedSnap: ($) => {
      const saved = savedMarks($.queries.progress)
      const puzzle = puzzleOf($.model, saved)
      if (busyOf($.model) || puzzle.kind !== "spin") {
        return $.model
      }
      if (snapMatches(puzzle, $.model.turns + $.model.dragTurns)) {
        const win = winFor($.model, saved, $.props.preferences.sound, 0)
        return $.evolve({ ...win.fields, snaps: $.model.snaps + 1 }).run(...win.commands)
      }
      return $.evolve({
        level: sessionLevel($.model, saved, ladder),
        result: "oops",
        mistakes: $.model.mistakes + 1,
        snaps: $.model.snaps + 1
      }).run(...cueIf($.props.preferences.sound, "blip"))
    },
    PickedTool: ($, { tool }) => $.evolve({ tool }).run(...cueIf($.props.preferences.sound, "blip")),
    TappedColumn: ($, { x, z }) => {
      const saved = savedMarks($.queries.progress)
      const puzzle = puzzleOf($.model, saved)
      if (busyOf($.model) || puzzle.kind !== "build") {
        return $.model
      }
      const before = builtOf($.model, puzzle.target.size)
      const tool = $.model.tool
      const after = paintColumn(before, x, z, tool, puzzle.height)
      if (sameColumns(after, before)) {
        return $.model
      }
      const erasing = tool === "eraser"
      const extra = erasing ? config.eraseCost : 0
      const base = {
        level: sessionLevel($.model, saved, ladder),
        built: after.columns,
        history: [...$.model.history, before.columns].slice(-config.undoLimit),
        hint: false,
        fresh: erasing ? null : { x, z, y: stackAt(after, x, z).length - 1 }
      }
      if (matchesViews(after, puzzle.target, puzzle.views, puzzle.height)) {
        const win = winFor({ ...$.model, ...base }, saved, $.props.preferences.sound, extra)
        return $.evolve({ ...base, ...win.fields }).run(...win.commands)
      }
      return $.evolve({ ...base, mistakes: $.model.mistakes + extra }).run(
        ...cueIf($.props.preferences.sound, erasing ? "blip" : "pop")
      )
    },
    ClickedUndo: ($) => {
      const previous = $.model.history.at(-1)
      if (busyOf($.model) || previous === undefined) {
        return $.model
      }
      return $.evolve({
        built: previous,
        history: $.model.history.slice(0, -1),
        fresh: null,
        mistakes: $.model.mistakes + config.undoCost
      }).run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedHint: ($) => {
      if (busyOf($.model)) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      return $.evolve({ level: sessionLevel($.model, saved, ladder), hint: true, mistakes: $.model.mistakes + 1 }).run(
        ...cueIf($.props.preferences.sound, "blip")
      )
    },
    TappedNetFace: ($, { index }) => {
      const saved = savedMarks($.queries.progress)
      const puzzle = puzzleOf($.model, saved)
      if (busyOf($.model) || puzzle.kind !== "net" || index === puzzle.marked) {
        return $.model
      }
      if (index === puzzle.answer) {
        return $.evolve({ level: sessionLevel($.model, saved, ladder), folding: true, hint: false, shake: null }).run(
          WaitForFold.make({}),
          ...cueIf($.props.preferences.sound, "pop")
        )
      }
      return $.evolve({
        level: sessionLevel($.model, saved, ladder),
        shake: index,
        mistakes: $.model.mistakes + 1,
        hint: false
      }).run(...cueIf($.props.preferences.sound, "blip"))
    },
    CompletedWaitForFold: ($) => {
      if (!$.model.folding) {
        return $.model
      }
      const win = winFor($.model, savedMarks($.queries.progress), $.props.preferences.sound, 0)
      return $.evolve(win.fields).run(...win.commands)
    },
    CompletedWaitBeforeNextRound: ($, { round }) =>
      round !== $.model.round || $.model.finished || $.model.result !== "solved"
        ? $.model
        : $.evolve({ ...freshRound, seed: nextSeed($.model.seed), round: $.model.round + 1, bumped: false }),
    ClickedAgain: ($) =>
      $.evolve({ ...freshRound, seed: nextSeed($.model.seed), round: 0, finished: false, bumped: false })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = strings(text)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const puzzle = makeTowerPuzzle(level, model.round, model.seed)
    const busy = busyOf(model)
    const solvedRounds = model.round + (model.result === "solved" ? 1 : 0)
    const glowHint = model.mistakes >= config.hintAfter && !model.hint && !busy
    const turns = model.turns + model.dragTurns
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps["painted-towers"].name,
            speak: { text: text.strings.games["painted-towers"].intro, preferences: h.props.preferences }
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
        toggle: PaintedTowersMessage.ToggledAge(),
        pick: (band) => PaintedTowersMessage.PickedAge({ band })
      })
    ]
    const stage = loading ? [] : TowerStage(h, { model, puzzle, text, busy, turns })
    const side = TowerSide(h, { model, puzzle, text, busy, turns, glowHint, solvedRounds })
    return PanelLayout(h, { header, stage, side })
  }
})

export const PaintedTowersPage = PaintedTowersPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
