import { Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Layer, Schema } from "effect"
import { GameProgressLayer, MarkGameProgress } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import type { Cue } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AppConfig } from "../../config.ts"
import { MatchRounds, OrderHueIds, ShadePaintColors, shadeHueColor } from "../../constants/light-and-dark.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  addShadeDrop,
  dropCount,
  fillsShelf,
  firstOpenCount,
  firstOpenRound,
  ladder,
  matchFeeling,
  nextJarCount,
  nextOpenRung,
  nextShadeDrop,
  NoShadeDrops,
  paintJar,
  placeJar,
  pour,
  seededPick,
  shadeProgressId,
  trayOrder
} from "../../engine/light-and-dark.ts"
import { oklabDistance } from "../../engine/oklab.ts"
import type { ShadeStep } from "../../engine/light-and-dark.ts"
import { textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { TipChip } from "../../components/game-kit/learn-kit.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed } from "../../engine/random.ts"
import { itemMark, doneItems } from "../../domain/progress.ts"
import { JarDragIds, LightAndDarkMessage, LightAndDarkModel, RungDragIds } from "./light-and-dark-message.ts"
import type { ShadeLab } from "./light-and-dark-message.ts"
import { LabStage, MakeStage, MatchStage } from "./components/lab-bench.ts"
import { OrderStage } from "./components/jar-line.ts"
import { LabSide } from "./components/lab-side.ts"
import { ModePicker } from "./components/mode-picker.ts"

const Game = "light-and-dark" as const
const config = AppConfig.lightAndDark
const paints = { ...ShadePaintColors, baseParts: config.baseParts }

const fresh = {
  drops: NoShadeDrops,
  lastDrop: null,
  poured: null,
  placed: [],
  selected: null,
  wrong: null,
  misses: 0,
  hint: false,
  step: null
} as const

const matchRound = (model: LightAndDarkModel) =>
  MatchRounds[model.round % MatchRounds.length] ?? { hue: "red" as const, white: 1, black: 0 }

const matchBase = (model: LightAndDarkModel): string => shadeHueColor(matchRound(model).hue)

const labOf = (model: LightAndDarkModel): ShadeLab => {
  const orderHue = seededPick(OrderHueIds, model.seed) ?? "blue"
  const base = model.mode === "match" ? matchBase(model) : shadeHueColor(model.hue)
  const jar = paintJar(base, model.drops, paints)
  const target = paintJar(matchBase(model), matchRound(model), paints)
  const feeling = matchFeeling(model.drops, oklabDistance(jar, target), config)
  const advice =
    model.mode === "match" && feeling === "far" && dropCount(model.drops) > 0
      ? nextShadeDrop(model.drops, base, target, paints, config.maxDrops)
      : null
  return {
    orderHue,
    rungs: ladder(shadeHueColor(orderHue), model.jarCount, config.range, paints),
    tray: trayOrder(model.jarCount, model.seed),
    jar,
    target,
    feeling,
    advice,
    finished:
      model.mode === "order"
        ? model.placed.length >= model.jarCount
        : model.mode === "match"
          ? feeling === "solved"
          : model.shelf.length >= config.ladderGoal,
    hintRung: model.hint ? nextOpenRung(model.jarCount, model.placed) : null
  }
}

const progressId = (model: LightAndDarkModel): string =>
  shadeProgressId(model.mode ?? "make", model.jarCount, model.round)

interface Outcome {
  readonly fields: Partial<LightAndDarkModel>
  readonly cue: Cue | null
  readonly finished: boolean
}

const quiet = (fields: Partial<LightAndDarkModel>, cue: Cue | null = null): Outcome => ({
  fields,
  cue,
  finished: false
})

const placeJarOn = (model: LightAndDarkModel, jar: number, rung: number): Outcome => {
  const placement = model.mode === "order" ? placeJar(labOf(model).rungs, model.placed, jar, rung) : "ignored"
  if (placement === "ignored") {
    return quiet({ selected: null })
  }
  if (placement === "wrong") {
    const misses = model.misses + 1
    return quiet({
      wrong: rung,
      wiggles: model.wiggles + 1,
      misses,
      hint: model.hint || misses >= config.hintAfter,
      selected: null
    })
  }
  const finished = placement === "finished"
  return {
    fields: { placed: [...model.placed, jar], selected: null, wrong: null, misses: 0, hint: false },
    cue: finished ? "fanfare" : "pop",
    finished
  }
}

const addDrop = (model: LightAndDarkModel, paint: "white" | "black"): Outcome => {
  if (model.mode === "match" && labOf(model).feeling === "solved") {
    return quiet({})
  }
  const drops = addShadeDrop(model.drops, paint, config.maxDrops)
  if (drops === model.drops) {
    return quiet({}, "blip")
  }
  const finished = model.mode === "match" && labOf({ ...model, drops }).feeling === "solved"
  return {
    fields: { drops, lastDrop: paint, dropKey: model.dropKey + 1, step: null, hint: false },
    cue: finished ? "fanfare" : "blip",
    finished
  }
}

const pourJar = (model: LightAndDarkModel): Outcome => {
  const color = labOf(model).jar
  const shelf = pour(model.shelf, color, config.pourLimit, config.sameDistance)
  if (shelf === model.shelf) {
    return quiet({ poured: model.shelf.find((jar) => oklabDistance(jar, color) < config.sameDistance) ?? null }, "blip")
  }
  const finished = fillsShelf(model.shelf.length, shelf.length, config.ladderGoal)
  return {
    fields: { shelf, poured: color, drops: NoShadeDrops, lastDrop: null, dropKey: model.dropKey + 1 },
    cue: finished ? "fanfare" : "pop",
    finished
  }
}

const commandsFor = (model: LightAndDarkModel, outcome: Outcome, sound: boolean) => [
  ...cueIf(sound, outcome.cue),
  ...(outcome.finished
    ? [Celebrate.make({}), MarkGameProgress.make({ game: Game, mark: itemMark(progressId(model)) })]
    : [])
]

const fieldsFor = (model: LightAndDarkModel, outcome: Outcome): Partial<LightAndDarkModel> => ({
  ...outcome.fields,
  won: outcome.finished ? [...model.won, progressId(model)] : model.won
})

const Playing = (h: Html.H<LightAndDarkMessage>, model: LightAndDarkModel, text: Text, preferences: Preferences) => {
  const strings = text.strings.games[Game]
  const mode = model.mode ?? "make"
  const lab = labOf(model)
  return PanelLayout(h, {
    onDrop: ({ item, target }) => LightAndDarkMessage.DroppedJar({ item, target }),
    header: [
      GameHeader(h, {
        text,
        title: text.strings.apps[Game].name,
        speak: { text: strings.intro, preferences }
      }),
      TipChip(h, strings.tips[mode], "bulb")
    ],
    stage: [
      LabStage(
        h,
        mode === "make"
          ? MakeStage(h, model, lab, text)
          : mode === "order"
            ? OrderStage(h, model, lab, text)
            : MatchStage(h, model, lab, text)
      )
    ],
    side: LabSide(h, model, lab, text)
  })
}

export const LightAndDarkPageNoDeps = Html.component({
  name: "LightAndDarkPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: LightAndDarkModel,
  message: LightAndDarkMessage,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, wrong: null, step: null, poured: null })
}).make({
  init: ($) =>
    $.set({
      ...fresh,
      mode: null,
      hue: "red",
      dropKey: 0,
      shelf: [],
      jarCount: config.orderCounts[0],
      seed: 0,
      wiggles: 0,
      round: 0,
      won: []
    }).run(rollSeed(LightAndDarkMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...fresh, seed }),
    PickedMode: ($, { mode }) => {
      const saved = savedMarks($.queries.progress)
      const won = [...doneItems(saved), ...$.model.won]
      const step = $.evolve({
        ...fresh,
        mode,
        shelf: [],
        seed: nextSeed($.model.seed),
        jarCount: firstOpenCount(config.orderCounts, won),
        round: firstOpenRound(MatchRounds.length, won)
      })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedAllModes: ($) => $.evolve({ mode: null }),
    PickedHue: ($, { hue }) => {
      const step = $.evolve({ hue, drops: NoShadeDrops, lastDrop: null, dropKey: $.model.dropKey + 1 })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    AddedDrop: ($, { paint }) => {
      const outcome = addDrop($.model, paint)
      return $.evolve(fieldsFor($.model, outcome)).run(...commandsFor($.model, outcome, $.props.preferences.sound))
    },
    ClickedPour: ($) => {
      const outcome = pourJar($.model)
      return $.evolve(fieldsFor($.model, outcome)).run(...commandsFor($.model, outcome, $.props.preferences.sound))
    },
    ClickedEmpty: ($) => $.evolve({ drops: NoShadeDrops, lastDrop: null, step: null, dropKey: $.model.dropKey + 1 }),
    ClickedHint: ($) => {
      if ($.model.mode === "match") {
        const step: ShadeStep = nextShadeDrop(
          $.model.drops,
          matchBase($.model),
          labOf($.model).target,
          paints,
          config.maxDrops
        )
        return $.evolve({ step })
      }
      return $.evolve({ hint: true })
    },
    ClickedNext: ($) => {
      if ($.model.mode === "order") {
        const count = nextJarCount(config.orderCounts, $.model.jarCount) ?? $.model.jarCount
        return $.evolve({ ...fresh, jarCount: count, seed: nextSeed($.model.seed) })
      }
      return $.evolve({ ...fresh, round: ($.model.round + 1) % MatchRounds.length, dropKey: $.model.dropKey + 1 })
    },
    ClickedAgain: ($) =>
      $.evolve({
        ...fresh,
        seed: nextSeed($.model.seed),
        shelf: $.model.mode === "make" ? [] : $.model.shelf,
        dropKey: $.model.dropKey + 1
      }),
    PickedJarCount: ($, { count }) => {
      const step = $.evolve({ ...fresh, jarCount: count, seed: nextSeed($.model.seed) })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    PickedJar: ($, { rung }) => {
      const step = $.evolve({ selected: $.model.selected === rung ? null : rung })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    TappedRung: ($, { rung }) => {
      const outcome = $.model.selected === null ? quiet({}) : placeJarOn($.model, $.model.selected, rung)
      return $.evolve(fieldsFor($.model, outcome)).run(...commandsFor($.model, outcome, $.props.preferences.sound))
    },
    DroppedJar: ($, { item, target }) => {
      const jar = JarDragIds.parse(item)
      const rung = RungDragIds.parse(target)
      const outcome = jar !== null && rung !== null ? placeJarOn($.model, jar, rung) : quiet({})
      return $.evolve(fieldsFor($.model, outcome)).run(...commandsFor($.model, outcome, $.props.preferences.sound))
    }
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const saved = savedMarks(h.queries.progress)
    const won = [...doneItems(saved), ...model.won]
    return model.mode === null
      ? ModePicker(h, won, text, h.props.preferences)
      : Playing(h, model, text, h.props.preferences)
  }
})

export const LightAndDarkPage = LightAndDarkPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
