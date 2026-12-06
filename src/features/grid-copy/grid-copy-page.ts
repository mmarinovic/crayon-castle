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
import { GridColors, GridPictures } from "../../constants/grid-copy.ts"
import type { GridPicture } from "../../constants/grid-copy.ts"
import { Preferences } from "../../domain/preferences.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import {
  currentCell,
  gridLevel,
  gridPictureFor,
  isGridDone,
  isNeighbor,
  segmentKey,
  snapPoint,
  stepBetween,
  targetSegments
} from "../../engine/grid-copy.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { nextSeed } from "../../engine/random.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"
import { GridBoard, GridModel } from "./components/grid-board.ts"
import { GridCopyEvents, GridCopyMessage, GridCopyModel } from "./grid-copy-message.ts"

const Game = "grid-copy" as const
const config = AppConfig.gridCopy
const ladder = config.ladder

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(GridCopyMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = { anchor: null, drawn: [], wrong: null, mistakes: 0, solved: false } as const

export const currentGridPicture = (model: GridCopyModel, saved: ReadonlyArray<ProgressMark>): GridPicture =>
  (model.solved ? GridPictures.find((picture) => picture.name === model.recent.at(-1)) : undefined) ??
  gridPictureFor(sessionLevel(model, saved, ladder), model.seed, model.recent)

export const GridCopyPageNoDeps = Html.component({
  name: "GridCopyPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: GridCopyModel,
  message: GridCopyMessage,
  events: GridCopyEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, anchor: null, wrong: null, bumped: false })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      seed: 0,
      recent: [],
      round: 0,
      finished: false,
      ageOpen: false,
      bumped: false,
      ...freshRound
    }).run(rollSeed(GridCopyMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(GridCopyEvents.RequestedBack()),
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
    PressedBoard: ($, { x, y }) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const picture = currentGridPicture($.model, savedMarks($.queries.progress))
      const anchor = snapPoint(x, y, picture.size, config.snap)
      return anchor === null ? $.model : $.evolve({ anchor, wrong: null })
    },
    MovedPointer: ($, { x, y }) => {
      const from = $.model.anchor
      if (from === null || $.model.solved || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const picture = currentGridPicture($.model, saved)
      const to = snapPoint(x, y, picture.size, config.snap)
      if (to === null || !isNeighbor(from, to)) {
        return $.model
      }
      const targets = targetSegments(picture)
      const step = stepBetween(targets, $.model.drawn, from, to)
      if (step === "wrong") {
        return $.evolve({ anchor: to, wrong: segmentKey(from, to), mistakes: $.model.mistakes + 1 }).run(
          ...cueIf($.props.preferences.sound, "blip")
        )
      }
      if (step === "again") {
        return $.evolve({ anchor: to, wrong: null })
      }
      const drawn = [...$.model.drawn, segmentKey(from, to)]
      if (!isGridDone(targets, drawn)) {
        return $.evolve({ anchor: to, drawn, wrong: null })
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const done = $.evolve({
        ...played.session,
        anchor: null,
        drawn,
        wrong: null,
        solved: true,
        recent: [...$.model.recent, picture.name].slice(-config.rememberRecent),
        round: next,
        finished,
        bumped: up
      }).run(...markLevelUp(Game, played), ...cueIf($.props.preferences.sound, finished || up ? "fanfare" : "pop"))
      return finished ? done.run(Celebrate.make({})) : done.run(WaitBeforeNextRound.make({ round: next }))
    },
    ReleasedBoard: ($) => ($.model.anchor === null ? $.model : $.evolve({ anchor: null })),
    CompletedWaitBeforeNextRound: ($, { round }) =>
      round !== $.model.round || $.model.finished || !$.model.solved
        ? $.model
        : $.evolve({ ...freshRound, seed: nextSeed($.model.seed), bumped: false }),
    ClickedAgain: ($) =>
      $.evolve({ ...freshRound, seed: nextSeed($.model.seed), round: 0, finished: false, bumped: false })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = text.strings.games[Game]
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const spec = gridLevel(level)
    const picture = currentGridPicture(model, saved)
    const name = s.pictures[picture.name]
    const targets = targetSegments(picture)
    const cell = spec.guided && !model.solved ? currentCell(targets, model.drawn, picture.size) : null
    const labels = !spec.guided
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
        toggle: GridCopyMessage.ToggledAge(),
        pick: (band) => GridCopyMessage.PickedAge({ band })
      })
    ]
    const stage = loading
      ? []
      : [
          h.div
            .key(`board-${model.seed}`)
            .class("grid place-items-center size-full @container-size")
            .children(
              GridBoard(h, {
                size: picture.size,
                lines: model.drawn,
                color: model.solved ? GridColors.ink : GridColors.pen,
                cell,
                labels,
                solved: model.solved,
                label: model.solved ? fill(s.solved, { name }) : s.board,
                wrong: model.wrong,
                anchor: model.anchor,
                press: (point) => GridCopyMessage.PressedBoard(point),
                move: (point) => GridCopyMessage.MovedPointer(point),
                release: GridCopyMessage.ReleasedBoard()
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
                  .children(Icon(h, "gridPencil", "size-full"))
              ],
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: GridCopyMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: GridCopyMessage.ClickedBack(),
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
        : Bubble(h, {
            key: model.wrong === null ? `ask-${picture.name}` : "wrong",
            tone: model.wrong === null ? "bg-butter" : "bg-blush",
            icon: "pen",
            children: [model.wrong === null ? fill(s.ask, { name }) : s.wrong]
          }),
      h.div
        .key("model")
        .class("w-[min(100%,15rem)] self-center compact:w-[min(100%,9rem)]")
        .children(
          GridModel(h, {
            size: picture.size,
            lines: targets,
            color: GridColors.ink,
            cell,
            labels,
            solved: false,
            label: fill(s.model, { name })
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

export const GridCopyPage = GridCopyPageNoDeps.pipe(Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer)))
