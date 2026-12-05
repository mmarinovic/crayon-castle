import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { GameProgressLayer, markLevel } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AppConfig } from "../../config.ts"
import { MarketColors, MarketShapes } from "../../constants/color-market.ts"
import { Preferences } from "../../domain/preferences.ts"
import { hintIndex, isOrderDone, marketRound, tapResult } from "../../engine/color-market.ts"
import type { MarketRound } from "../../engine/color-market.ts"
import {
  finishRound,
  newLevelSession,
  pickAge,
  sessionBand,
  sessionLevel,
  startSession
} from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { textFor } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { PlayRail, RailButton, RailDivider, RailLayout, stageArea } from "../../components/game-kit/rail-layout.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { HeadRow } from "../../components/game-kit/head-row.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed, seededRandom } from "../../engine/random.ts"
import { SoundRailButton, requestSound } from "../../components/game-kit/sound-toggle.ts"
import { ColorMarketMessage, ColorMarketModel } from "./color-market-message.ts"
import { Market } from "./components/market-stall.ts"

const Game = "color-market" as const
const config = AppConfig.colorMarket
const ladder = config.ladder

export const ColorMarketEvents = UiSchema.TaggedEnum({
  RequestedBack: {},
  RequestedPreferences: { preferences: Preferences }
})

const WaitBeforeNextList = Command.make(
  "WaitBeforeNextList",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(ColorMarketMessage.CompletedWaitBeforeNextList({ round }))
    )
)

const roundOf = (level: number, seed: number): MarketRound =>
  marketRound(level, MarketColors, MarketShapes, seededRandom(seed))

const freshList = {
  taken: [],
  misses: 0,
  hints: 0,
  hint: null,
  wrong: null,
  between: false,
  climbed: false
} as const

export const ColorMarketPageNoDeps = Html.component({
  name: "ColorMarketPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: ColorMarketModel,
  message: ColorMarketMessage,
  events: ColorMarketEvents,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) }
  },
  restore: (model) => ({ ...model, wrong: null, between: false, hint: null })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      roundLevel: null,
      seed: 0,
      round: 0,
      finished: false,
      wiggles: 0,
      lists: [],
      heard: null,
      ...freshList
    }).run(rollSeed(ColorMarketMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshList, roundLevel: null, seed }),
    ClickedBack: ($) => $.emit(ColorMarketEvents.RequestedBack()),
    ClickedItem: ($, { index }) => {
      if ($.model.between || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const started = startSession($.model, saved, ladder)
      const round = roundOf(started.level, $.model.seed)
      const result = tapResult(round, $.model.taken, index)
      const item = round.shelf[index]
      if (result === "gone" || item === undefined) {
        return $.model
      }
      const sound = $.props.preferences.sound
      if (result !== "take") {
        const misses = $.model.misses + (result === "wrong" ? 1 : 0)
        const step = $.evolve({
          ...started,
          misses,
          wrong: index,
          wiggles: (wiggles) => wiggles + 1,
          hint: (hint) => (misses >= config.hintAfter ? (hintIndex(round, $.model.taken) ?? hint) : hint)
        })
        return step.run(...cueIf(sound, "blip"))
      }
      const taken = [...$.model.taken, index]
      if (!isOrderDone(round, taken)) {
        const step = $.evolve({
          ...started,
          taken,
          wrong: null,
          hint: (hint) => (hint === index ? null : hint)
        })
        return step.run(...cueIf(sound, "pop"))
      }
      const played = finishRound(started, saved, judgeRound($.model.misses + $.model.hints, ladder), ladder)
      return $.evolve({
        ...played.session,
        roundLevel: started.level,
        taken,
        wrong: null,
        hint: null,
        between: true,
        climbed: played.move === "up",
        lists: (lists) => [...lists, round.orders.map((order) => order.color)]
      }).run(
        markLevel(Game, played.session.level),
        WaitBeforeNextList.make({ round: $.model.round }),
        ...cueIf(sound, "fanfare")
      )
    },
    CompletedWaitBeforeNextList: ($, { round: waited }) => {
      if (waited !== $.model.round || !$.model.between) {
        return $.model
      }
      const round = $.model.round + 1
      if (round >= config.rounds) {
        return $.evolve({ between: false, finished: true, round, heard: null }).run(Celebrate.make({}))
      }
      return $.evolve({ ...freshList, round, roundLevel: null, seed: nextSeed($.model.seed) })
    },
    ClickedHint: ($) => {
      if ($.model.between || $.model.finished) {
        return $.model
      }
      const started = startSession($.model, savedMarks($.queries.progress), ladder)
      const round = roundOf(started.level, $.model.seed)
      const step = $.evolve({ ...started, hints: (hints) => hints + 1, hint: hintIndex(round, $.model.taken) })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      const step = $.evolve({ ...freshList, ...session, roundLevel: null, seed: nextSeed($.model.seed) })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedAgain: ($) => {
      const step = $.evolve({
        ...freshList,
        roundLevel: null,
        seed: nextSeed($.model.seed),
        round: 0,
        finished: false,
        lists: [],
        heard: null
      })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedTrophy: ($, { color }) => {
      const step = $.evolve({ heard: color })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ToggledSound: requestSound(ColorMarketEvents.RequestedPreferences)
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games[Game]
    const saved = savedMarks(h.queries.progress)
    const level = model.roundLevel ?? sessionLevel(model, saved, ladder)
    const sound = h.props.preferences.sound
    return RailLayout(h).children(
      HeadRow(h, {
        children: [
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: text.strings.games[Game].intro, preferences: h.props.preferences }
          }),
          AgeChip(h, {
            variant: "cycle",
            look: "butter",
            title: true,
            band: sessionBand(model, saved, ladder),
            label: strings.age,
            pick: (band) => ColorMarketMessage.PickedAge({ band })
          })
        ]
      }),
      h.div
        .class(stageArea, "flex flex-col")
        .children(Market(h, model, level, h.props.preferences, text, roundOf(level, model.seed))),
      PlayRail(h).children(
        RailButton(h, {
          icon: "bulb",
          label: strings.hint,
          message: ColorMarketMessage.ClickedHint(),
          disabled: model.between || model.finished,
          glow: model.misses >= config.hintAfter && model.hint === null
        }),
        RailDivider(h),
        SoundRailButton(h, { sound, text, toggled: ColorMarketMessage.ToggledSound })
      )
    )
  }
})

export const ColorMarketPage = ColorMarketPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
