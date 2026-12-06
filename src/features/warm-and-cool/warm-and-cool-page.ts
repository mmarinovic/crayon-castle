import { Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Layer, Schema } from "effect"
import { GameProgressLayer, MarkGameProgress } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { Preferences } from "../../domain/preferences.ts"
import { nextWarmCoolLevel, paintPart, pickCrayon, quiet, sortInto, startRound } from "../../engine/warm-and-cool.ts"
import type { WarmCoolOutcome } from "../../engine/warm-and-cool.ts"
import { textFor } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed } from "../../engine/random.ts"
import { itemMark, doneItems } from "../../domain/progress.ts"
import { WarmAndCoolMessage, WarmAndCoolModel, warmCoolRules } from "./warm-and-cool-message.ts"
import { Picker } from "./components/level-picker.ts"
import { Playing } from "./components/warm-play.ts"

const Game = "warm-and-cool" as const

const commandsFor = (model: WarmAndCoolModel, outcome: WarmCoolOutcome, sound: boolean) => {
  const cue = outcome.cue
  const level = model.level
  return [
    ...cueIf(sound, cue),
    ...(outcome.finished && level !== null
      ? [Celebrate.make({}), MarkGameProgress.make({ game: Game, mark: itemMark(level) })]
      : [])
  ]
}

const fieldsFor = (model: WarmAndCoolModel, outcome: WarmCoolOutcome): Partial<WarmAndCoolModel> => ({
  ...outcome.fields,
  won: outcome.finished && model.level !== null ? [...model.won, model.level] : model.won
})

export const WarmAndCoolPageNoDeps = Html.component({
  name: "WarmAndCoolPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: WarmAndCoolModel,
  message: WarmAndCoolMessage,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, fresh: null, last: null, missed: null })
}).make({
  init: ($) =>
    $.set({ ...startRound("basics", 0, warmCoolRules), level: null, won: [] }).run(
      rollSeed(WarmAndCoolMessage.CompletedRollSeed)
    ),
  update: {
    CompletedRollSeed: ($, { seed }) =>
      $.model.level === null ? $.evolve({ seed }) : $.evolve(startRound($.model.level, seed, warmCoolRules)),
    PickedLevel: ($, { level }) => {
      const step = $.evolve(startRound(level, nextSeed($.model.seed), warmCoolRules))
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedAllLevels: ($) => $.evolve({ level: null }),
    ClickedNext: ($) => {
      const level = nextWarmCoolLevel($.model.level)
      return level === undefined
        ? $.evolve({ level: null })
        : $.evolve(startRound(level, nextSeed($.model.seed), warmCoolRules))
    },
    ClickedAgain: ($) =>
      $.model.level === null ? $.model : $.evolve(startRound($.model.level, nextSeed($.model.seed), warmCoolRules)),
    ClickedHint: ($) => $.evolve({ hint: true }),
    PickedItem: ($, { id }) => {
      const step = $.evolve({ selected: $.model.selected === id ? null : id, missed: null })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    TappedSide: ($, { side }) => {
      const outcome = $.model.selected === null ? quiet({}) : sortInto($.model, $.model.selected, side, warmCoolRules)
      return $.evolve(fieldsFor($.model, outcome)).run(...commandsFor($.model, outcome, $.props.preferences.sound))
    },
    DroppedItem: ($, { item, target }) => {
      const outcome =
        target === "warm" || target === "cool" ? sortInto($.model, item, target, warmCoolRules) : quiet({})
      return $.evolve(fieldsFor($.model, outcome)).run(...commandsFor($.model, outcome, $.props.preferences.sound))
    },
    PickedCrayon: ($, { color }) => {
      const outcome = pickCrayon($.model, color, warmCoolRules)
      return $.evolve(fieldsFor($.model, outcome)).run(...commandsFor($.model, outcome, $.props.preferences.sound))
    },
    PaintedPart: ($, { index }) => {
      const outcome = paintPart($.model, index, warmCoolRules)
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

export const WarmAndCoolPage = WarmAndCoolPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
