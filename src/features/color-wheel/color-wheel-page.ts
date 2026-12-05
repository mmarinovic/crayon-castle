import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { GameProgressLayer, MarkGameProgress } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { AppConfig } from "../../config.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  dropPaint,
  isWheelColorId,
  nextFriend,
  nextLevel,
  quiet,
  startRound,
  tapBowl,
  tapSlot
} from "../../engine/color-wheel.ts"
import type { WheelOutcome } from "../../engine/color-wheel.ts"
import { textFor } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed } from "../../engine/random.ts"
import { itemMark, doneItems } from "../../domain/progress.ts"
import { ColorWheelMessage, ColorWheelModel } from "./color-wheel-message.ts"
import { Picker } from "./components/level-picker.ts"
import { Playing } from "./components/wheel-play.ts"

const Game = "color-wheel" as const
const hintAfter = AppConfig.colorWheel.hintAfter

const WaitForFriends = Command.make("WaitForFriends", {}, () =>
  Effect.sleep(Duration.millis(AppConfig.colorWheel.friendPauseMs)).pipe(
    Effect.as(ColorWheelMessage.CompletedWaitForFriends())
  )
)

const commandsFor = (model: ColorWheelModel, outcome: WheelOutcome, sound: boolean) => {
  const level = model.level
  const cue = outcome.cue
  return [
    ...cueIf(sound, cue),
    ...(outcome.waitForFriends ? [WaitForFriends.make({})] : []),
    ...(outcome.finished && level !== null
      ? [Celebrate.make({}), MarkGameProgress.make({ game: Game, mark: itemMark(level) })]
      : [])
  ]
}

const fieldsFor = (model: ColorWheelModel, outcome: WheelOutcome): Partial<ColorWheelModel> => ({
  ...outcome.fields,
  won: outcome.finished && model.level !== null ? [...model.won, model.level] : model.won
})

export const ColorWheelPageNoDeps = Html.component({
  name: "ColorWheelPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: ColorWheelModel,
  message: ColorWheelMessage,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, fresh: null, wrong: null, sparkles: [], spins: 0, friendFound: false })
}).make({
  init: ($) =>
    $.set({ ...startRound("primaries", 0), level: null, sparkleKey: 0, wiggles: 0, won: [] }).run(
      rollSeed(ColorWheelMessage.CompletedRollSeed)
    ),
  update: {
    CompletedRollSeed: ($, { seed }) =>
      $.model.level === null ? $.evolve({ seed }) : $.evolve(startRound($.model.level, seed)),
    PickedLevel: ($, { level }) => {
      const step = $.evolve(startRound(level, nextSeed($.model.seed)))
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedAllLevels: ($) => $.evolve({ level: null }),
    ClickedAgain: ($) =>
      $.model.level === null ? $.model : $.evolve(startRound($.model.level, nextSeed($.model.seed))),
    ClickedNext: ($) => {
      const level = nextLevel($.model.level)
      return level === undefined ? $.evolve({ level: null }) : $.evolve(startRound(level, nextSeed($.model.seed)))
    },
    ClickedHint: ($) => $.evolve({ hint: true }),
    ClickedEmptyBowl: ($) => $.evolve({ bowl: [], notice: null, selected: null }),
    ClickedSpin: ($) => {
      const step = $.evolve({ spins: (spins) => spins + 1, fresh: null })
      return step.run(...cueIf($.props.preferences.sound, "fanfare"))
    },
    PickedPaint: ($, { item }) => {
      const step = $.evolve({ selected: $.model.selected === item ? null : item })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    TappedBowl: ($) => {
      const outcome = tapBowl($.model, hintAfter)
      return $.evolve(fieldsFor($.model, outcome)).run(...commandsFor($.model, outcome, $.props.preferences.sound))
    },
    TappedSlot: ($, { id }) => {
      const outcome = tapSlot($.model, id, hintAfter)
      return $.evolve(fieldsFor($.model, outcome)).run(...commandsFor($.model, outcome, $.props.preferences.sound))
    },
    DroppedPaint: ($, { item, target }) => {
      const outcome = isWheelColorId(item) && target !== null ? dropPaint($.model, item, target, hintAfter) : quiet({})
      return $.evolve(fieldsFor($.model, outcome)).run(...commandsFor($.model, outcome, $.props.preferences.sound))
    },
    CompletedWaitForFriends: ($) => {
      const outcome = nextFriend($.model)
      return $.evolve(fieldsFor($.model, outcome)).run(...commandsFor($.model, outcome, $.props.preferences.sound))
    }
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const saved = savedMarks(h.queries.progress)
    const won = [...doneItems(saved), ...model.won]
    return model.level === null
      ? Picker(h, won, text, h.props.preferences)
      : Playing(h, model, text, h.props.preferences)
  }
})

export const ColorWheelPage = ColorWheelPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
