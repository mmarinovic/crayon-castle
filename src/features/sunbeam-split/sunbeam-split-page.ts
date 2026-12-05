import { Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { GameProgressLayer, markLevel } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import { AppConfig } from "../../config.ts"
import { SunbeamLevels } from "../../constants/sunbeam-split.ts"
import { Preferences } from "../../domain/preferences.ts"
import { memoLast } from "../../engine/memo.ts"
import { bandOfLevel, finishRound, newLevelSession, pickAge, startSession } from "../../engine/level-session.ts"
import type { StartedLevelSession } from "../../engine/level-session.ts"
import { judgeEffort } from "../../engine/staircase.ts"
import {
  applyVariant,
  fewestTaps,
  gemIndexes,
  hintPiece,
  IdentityVariant,
  isGemLit,
  isSolved,
  startStates,
  tapPiece,
  trace,
  variantsFor
} from "../../engine/sunbeam-split.ts"
import type { Board } from "../../engine/sunbeam-split.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { PlayRail, RailButton, RailDivider, RailLayout, stageArea } from "../../components/game-kit/rail-layout.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"
import { LightAndInk } from "../../components/game-kit/light-kit.ts"
import { LightTable } from "./components/light-table.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { seededRandom } from "../../engine/random.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { SoundRailButton, requestSound } from "../../components/game-kit/sound-toggle.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { BigButton } from "../../components/game-kit/play-controls.ts"
import { clamp } from "../../engine/geometry.ts"

const Game = "sunbeam-split" as const
const Levels = SunbeamLevels.length
const ladder = AppConfig.sunbeamSplit.ladder

export const SunbeamSplitMessage = UiSchema.TaggedEnum({
  TappedPiece: { index: Schema.Number },
  ClickedHint: {},
  ClickedRestart: {},
  ClickedNext: {},
  ClickedAgain: {},
  ...PickedAgeMessage,
  ToggledSound: { sound: Schema.Boolean }
})
type SunbeamSplitMessage = typeof SunbeamSplitMessage.Type

export const SunbeamSplitEvents = UiSchema.TaggedEnum({
  RequestedPreferences: { preferences: Preferences }
})

const PlayingSchema = Schema.Struct({ level: Schema.Number, round: Schema.Number })
type Playing = typeof PlayingSchema.Type

const SunbeamSplitModel = Schema.Struct({
  ...LevelSessionFields,
  playing: Schema.NullOr(PlayingSchema),
  states: Schema.NullOr(Schema.Array(Schema.Number)),
  taps: Schema.Number,
  hints: Schema.Number,
  hint: Schema.NullOr(Schema.Number),
  solved: Schema.Boolean
})
type SunbeamSplitModel = typeof SunbeamSplitModel.Type

const fresh = { states: null, taps: 0, hints: 0, hint: null, solved: false } as const

const boardAt = memoLast((level: number, round: number): Board => {
  const boards = SunbeamLevels[clamp(level, 0, Levels - 1)] ?? SunbeamLevels[0] ?? []
  const base = boards[round % Math.max(1, boards.length)] ?? { cols: 1, rows: 1, pieces: [] }
  const variants = variantsFor(base)
  const pick = Math.floor(seededRandom(round * 7919 + level * 31 + 7)() * variants.length)
  return applyVariant(base, variants[pick] ?? IdentityVariant)
})

const boardOf = (playing: Playing): Board => boardAt(playing.level - 1, playing.round)

const firstStates = memoLast((board: Board): ReadonlyArray<number> => startStates(board))

const fewestFromStart = memoLast((board: Board): number => fewestTaps(board, firstStates(board)))

const resolve = (model: SunbeamSplitModel, saved: ReadonlyArray<ProgressMark>) => {
  const session = startSession(model, saved, ladder)
  return { session, playing: model.playing ?? { level: session.level, round: 0 } }
}

const litCount = (board: Board, states: ReadonlyArray<number>): number => {
  const lit = trace(board, states)
  return gemIndexes(board).filter((index) => isGemLit(board, lit, index)).length
}

const TopBar = (h: Html.H<SunbeamSplitMessage>, session: StartedLevelSession, text: Text) => {
  const strings = text.strings.games[Game]
  return h.div.class("flex items-center gap-2.5 min-w-0 compact:gap-2").children(
    LevelMeter(h, {
      look: "streak",
      level: session.level,
      wins: session.wins,
      upAfter: ladder.upAfter,
      label: fill(strings.level, { level: session.level })
    }),
    h.p
      .class(
        "m-0 flex-1 min-w-0 flex items-center gap-2 px-3 py-1.5 min-h-12 border-2 border-ink rounded-full bg-butter text-[0.98rem] leading-tight text-balance compact:text-[0.85rem] compact:px-2.5"
      )
      .children(Icon(h, "prism", "size-5 flex-none"), strings.tapHere),
    AgeChip(h, {
      variant: "cycle",
      look: "lilac",
      band: session.band,
      label: strings.agesBand,
      pick: (band) => SunbeamSplitMessage.PickedAge({ band })
    })
  )
}

export const SunbeamSplitPageNoDeps = Html.component({
  name: "SunbeamSplitPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: SunbeamSplitModel,
  message: SunbeamSplitMessage,
  events: SunbeamSplitEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, hint: null })
}).make({
  init: () => ({ ...newLevelSession, playing: null, ...fresh }),
  update: {
    TappedPiece: ($, { index }) => {
      if ($.model.solved) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const { session, playing } = resolve($.model, saved)
      const board = boardOf(playing)
      const before = $.model.states ?? firstStates(board)
      const states = tapPiece(board, before, index)
      if (states === before) {
        return $.model
      }
      const solved = isSolved(board, states)
      const taps = $.model.taps + 1
      const brighter = litCount(board, states) > litCount(board, before)
      const next = solved
        ? finishRound(
            session,
            saved,
            judgeEffort({ taps, fewest: fewestFromStart(board), hints: $.model.hints }, AppConfig.sunbeamSplit.effort),
            ladder
          ).session
        : session
      const step = $.evolve({ ...next, playing, states, taps, hint: null, solved })
      const sounded = step.run(...cueIf($.props.preferences.sound, solved ? "fanfare" : brighter ? "pop" : "blip"))
      return solved ? sounded.run(Celebrate.make({})).run(markLevel(Game, next.level)) : sounded
    },
    ClickedHint: ($) => {
      const { session, playing } = resolve($.model, savedMarks($.queries.progress))
      const board = boardOf(playing)
      const hint = hintPiece(board, $.model.states ?? firstStates(board))
      const step = $.evolve({ ...session, playing, hint, hints: (hints) => hints + (hint === null ? 0 : 1) })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedRestart: ($) => {
      const { session, playing } = resolve($.model, savedMarks($.queries.progress))
      const step = $.evolve({ ...session, playing, states: null, hint: null, solved: false })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedNext: ($) => {
      const { session, playing } = resolve($.model, savedMarks($.queries.progress))
      const step = $.evolve({ ...session, playing: { level: session.level, round: playing.round + 1 }, ...fresh })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedAgain: ($) => {
      const { session, playing } = resolve($.model, savedMarks($.queries.progress))
      const step = $.evolve({ ...session, playing, ...fresh })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    PickedAge: ($, { band }) => {
      const saved = savedMarks($.queries.progress)
      const { playing } = resolve($.model, saved)
      const session = pickAge(band, saved, ladder)
      const step = $.evolve({
        ...session,
        playing: { level: session.level, round: playing.round + 1 },
        ...fresh
      })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ToggledSound: requestSound(SunbeamSplitEvents.RequestedPreferences)
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games[Game]
    const sound = h.props.preferences.sound
    const ready = model.level !== null || !AsyncResult.isInitial(h.queries.progress)
    const { session, playing } = resolve(model, savedMarks(h.queries.progress))
    const board = boardOf(playing)
    const states = model.states ?? firstStates(board)
    const lit = trace(board, states)
    const stuck = !model.solved && model.taps - fewestFromStart(board) >= AppConfig.sunbeamSplit.hintAfterTaps
    return RailLayout(h).children(
      h.div.class("[grid-area:head] min-w-0").children(
        GameHeader(h, {
          text,
          title: text.strings.apps[Game].name,
          speak: { text: text.strings.games[Game].intro, preferences: h.props.preferences }
        })
      ),
      h.div.class(stageArea, "flex flex-col gap-3 compact:gap-2").children(
        TopBar(h, session, text),
        h.div.class("relative flex-1 min-h-0 w-full grid place-items-center @container-size").children(
          ready &&
            h.div
              .key(`board-${playing.level}-${playing.round}`)
              .class("absolute inset-0 motion-safe:animate-swirl")
              .children(
                LightTable(
                  h,
                  {
                    board,
                    states,
                    lit,
                    hint: model.hint,
                    fresh: model.taps === 0,
                    demo: model.taps === 0 && bandOfLevel(playing.level, ladder) === "3-4",
                    solved: model.solved,
                    round: playing.round,
                    onTap: (index) => SunbeamSplitMessage.TappedPiece({ index })
                  },
                  text
                )
              )
        ),
        model.solved &&
          FinishCard(h, {
            look: "bottom",
            title: strings.won,
            actions: [
              LightAndInk(h, { lightLabel: strings.lightRule, inkLabel: strings.inkRule, focus: "light" }),
              h.div.class("flex flex-wrap justify-center gap-2.5 w-full").children(
                BigButton(h, {
                  icon: "sparkle",
                  label: strings.next,
                  message: SunbeamSplitMessage.ClickedNext(),
                  tone: "primary"
                }),
                BigButton(h, {
                  icon: "undo",
                  label: strings.again,
                  message: SunbeamSplitMessage.ClickedAgain(),
                  tone: "done"
                })
              )
            ]
          })
      ),
      PlayRail(h).children(
        RailButton(h, {
          icon: "bulb",
          label: strings.hint,
          message: SunbeamSplitMessage.ClickedHint(),
          disabled: model.solved,
          pressed: model.hint !== null,
          glow: stuck && model.hint === null
        }),
        RailButton(h, {
          icon: "undo",
          label: strings.restart,
          message: SunbeamSplitMessage.ClickedRestart(),
          disabled: model.solved || model.states === null
        }),
        RailDivider(h),
        SoundRailButton(h, { sound, text, toggled: SunbeamSplitMessage.ToggledSound })
      )
    )
  }
})

export const SunbeamSplitPage = SunbeamSplitPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
