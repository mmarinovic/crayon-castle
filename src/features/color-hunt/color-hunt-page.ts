import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { GameProgressLayer, MarkGameProgress, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AppConfig } from "../../config.ts"
import { HuntLevels, HuntScenes, ToddlerLevels, ToddlerShapes } from "../../constants/color-hunt.ts"
import type { HuntLevel } from "../../constants/color-hunt.ts"
import { Preferences } from "../../domain/preferences.ts"
import { finishRound, newLevelSession, sameStartForEveryAge, sessionLevel } from "../../engine/level-session.ts"
import type { LevelRules } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import {
  dealHunt,
  hintAfterMiss,
  isMatch,
  isRoundDone,
  objectsLeft,
  toddlerSpot,
  toddlerTilt
} from "../../engine/color-hunt.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { PlayRail, RailButton, RailDivider, RailLayout, stageArea } from "../../components/game-kit/rail-layout.ts"
import type { PlacedThing } from "./components/hunt-board.ts"
import { SceneStage, TargetBar, WonBar } from "./components/hunt-bars.ts"
import { Picker } from "./components/hunt-picker.ts"
import { ColorHuntMessage, ColorHuntModel } from "./color-hunt-message.ts"
import type { HuntRound } from "./color-hunt-message.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed, seededRandom } from "../../engine/random.ts"
import { doneItems, itemMark } from "../../domain/progress.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { SoundRailButton, requestSound } from "../../components/game-kit/sound-toggle.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { BigButton } from "../../components/game-kit/play-controls.ts"

const Game = "color-hunt" as const

export const ColorHuntEvents = UiSchema.TaggedEnum({
  RequestedPreferences: { preferences: Preferences }
})

const ladder: LevelRules = {
  minLevel: 1,
  maxLevel: HuntLevels.length,
  ...AppConfig.colorHunt.stairs,
  ages: sameStartForEveryAge(1)
}

const suggestedIndex = (saved: ReadonlyArray<ProgressMark>): number => sessionLevel(newLevelSession, saved, ladder) - 1

const WaitBeforeNextColor = Command.make("WaitBeforeNextColor", { args: { round: Schema.Number } }, ({ round }) =>
  Effect.sleep(Duration.millis(AppConfig.colorHunt.nextColorDelayMs)).pipe(
    Effect.as(ColorHuntMessage.CompletedWaitBeforeNextColor({ round }))
  )
)

const levelsFor = (toddler: boolean): ReadonlyArray<HuntLevel> => (toddler ? ToddlerLevels : HuntLevels)

const toddlerThings = (level: HuntLevel, wide: boolean): ReadonlyArray<PlacedThing> => {
  const kinds = ToddlerShapes[level.scene]
  return kinds.map((kind, index) => ({
    kind,
    ...toddlerSpot(index, kinds.length, wide),
    size: AppConfig.colorHunt.toddlerSize,
    tilt: toddlerTilt(index, AppConfig.colorHunt.toddlerTilt)
  }))
}

const roundOf = (toddler: boolean, levelIndex: number | null, seed: number): HuntRound | null => {
  const level = levelIndex === null ? undefined : levelsFor(toddler)[levelIndex]
  const scene = HuntScenes.find((candidate) => candidate.id === level?.scene)
  if (level === undefined || scene === undefined) {
    return null
  }
  const count = toddler ? ToddlerShapes[level.scene].length : scene.spots.length
  const deal = dealHunt(
    count,
    level.colors,
    {
      rounds: toddler ? AppConfig.colorHunt.toddlerRounds : AppConfig.colorHunt.rounds,
      minPerColor: AppConfig.colorHunt.minPerColor,
      maxPerColor: AppConfig.colorHunt.maxPerColor
    },
    seededRandom(seed)
  )
  return {
    level,
    deal,
    things: (wide) => (toddler ? toddlerThings(level, wide) : scene.spots)
  }
}

const currentRound = (model: ColorHuntModel): HuntRound | null => roundOf(model.toddler, model.index, model.seed)

const announce = (preferences: Preferences, toddler: boolean, index: number | null, seed: number, round: number) => {
  const target = roundOf(toddler, index, seed)?.deal.targets[round]
  if (!preferences.voice || target === undefined) {
    return []
  }
  const strings = textFor(preferences.language).strings.games[Game]
  return [
    SpeakWords.make({
      words: fill(strings.find, { color: strings.colors[target] }),
      language: preferences.language
    })
  ]
}

const fresh = {
  round: 0,
  found: [],
  between: false,
  hint: null,
  misses: 0,
  wrong: null,
  slips: 0,
  upcoming: null
} as const

const Playing = (
  h: Html.H<ColorHuntMessage>,
  model: ColorHuntModel,
  round: HuntRound,
  sound: boolean,
  text: Text,
  preferences: Preferences
) => {
  const strings = text.strings.games[Game]
  const target = round.deal.targets[model.round] ?? null
  const finished = target === null
  return RailLayout(h).children(
    h.div.class("[grid-area:head] min-w-0").children(
      GameHeader(h, {
        text,
        title: text.strings.apps[Game].name,
        speak: { text: text.strings.games[Game].intro, preferences }
      })
    ),
    h.div.class(stageArea, "flex flex-col gap-3 compact:gap-2").children(
      target === null ? WonBar(h, round, text) : TargetBar(h, model, round, target, text, preferences),
      SceneStage(h, model, round, target, text),
      finished &&
        FinishCard(h, {
          look: "bottom",
          title: strings.won,
          actions: [
            BigButton(h, {
              icon: "sparkle",
              label: strings.next,
              message: ColorHuntMessage.ClickedNext(),
              tone: "primary"
            }),
            BigButton(h, {
              icon: "shuffle",
              label: strings.again,
              message: ColorHuntMessage.ClickedAgain(),
              tone: "done"
            }),
            BigButton(h, { icon: "grid", label: strings.all, message: ColorHuntMessage.ClickedAllLevels() })
          ]
        })
    ),
    PlayRail(h).children(
      RailButton(h, {
        icon: "bulb",
        label: strings.hint,
        message: ColorHuntMessage.ClickedHint(),
        disabled: finished || model.between,
        glow: model.misses >= AppConfig.colorHunt.glowAfterMisses && model.hint === null
      }),
      RailButton(h, { icon: "shuffle", label: strings.newRound, message: ColorHuntMessage.ClickedNewColors() }),
      RailDivider(h),
      RailButton(h, { icon: "grid", label: strings.all, message: ColorHuntMessage.ClickedAllLevels() }),
      SoundRailButton(h, { sound, text, toggled: ColorHuntMessage.ToggledSound })
    )
  )
}

export const ColorHuntPageNoDeps = Html.component({
  name: "ColorHuntPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: ColorHuntModel,
  message: ColorHuntMessage,
  events: ColorHuntEvents,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) }
  },
  restore: (model) => ({
    ...model,
    round: model.between ? model.round + 1 : model.round,
    between: false,
    wrong: null
  })
}).make({
  init: ($) =>
    $.set({
      toddler: false,
      index: null,
      seed: 0,
      ...newLevelSession,
      ...fresh,
      wiggles: 0,
      spoken: 0,
      solved: []
    }).run(rollSeed(ColorHuntMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ seed, ...fresh }),
    PickedLittleHunter: ($) => {
      const step = $.evolve({ toddler: true, index: null })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    PickedBigHunter: ($) => {
      const step = $.evolve({ toddler: false, index: null })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    PickedLevel: ($, { index }) => {
      const seed = nextSeed($.model.seed)
      const step = $.evolve({ index, seed, ...fresh, spoken: (spoken) => spoken + 1 })
      return step.run(
        ...cueIf($.props.preferences.sound, "pop"),
        ...announce($.props.preferences, $.model.toddler, index, seed, 0)
      )
    },
    ClickedThing: ($, { index }) => {
      const round = currentRound($.model)
      const target = round?.deal.targets[$.model.round]
      if (round === null || target === undefined || $.model.between || $.model.found.includes(index)) {
        return $.model
      }
      const sound = $.props.preferences.sound
      if (!isMatch(round.deal.colors, index, target)) {
        const misses = $.model.misses + 1
        const left = objectsLeft(round.deal.colors, $.model.found, target)
        const step = $.evolve({
          misses,
          slips: (slips) => slips + 1,
          wrong: index,
          wiggles: (wiggles) => wiggles + 1,
          hint: (hint) => hintAfterMiss(misses, left, hint, AppConfig.colorHunt.hintAfterMisses)
        })
        return step.run(...cueIf(sound, "blip"))
      }
      const found = [...$.model.found, index]
      if (!isRoundDone(round.deal.colors, found, target)) {
        const step = $.evolve({ found, misses: 0, wrong: null, hint: (hint) => (hint === index ? null : hint) })
        return step.run(...cueIf(sound, "pop"))
      }
      const last = $.model.round + 1 >= round.deal.targets.length
      if (!last) {
        const step = $.evolve({ found, misses: 0, wrong: null, hint: null, between: true }).run(
          WaitBeforeNextColor.make({ round: $.model.round })
        )
        return step.run(...cueIf(sound, "fanfare"))
      }
      const id = round.level.id
      const played = $.model.toddler
        ? null
        : finishRound(
            { ...$.model, level: ($.model.index ?? 0) + 1 },
            savedMarks($.queries.progress),
            judgeRound($.model.slips, ladder),
            ladder
          )
      const step = $.evolve({
        ...played?.session,
        upcoming: played === null ? null : played.session.level - 1,
        found,
        misses: 0,
        wrong: null,
        hint: null,
        round: (value) => value + 1,
        solved: (solved) => (solved.includes(id) ? solved : [...solved, id])
      })
        .run(Celebrate.make({}))
        .run(MarkGameProgress.make({ game: Game, mark: itemMark(id) }))
      return step.run(...(played === null ? [] : markLevelUp(Game, played)), ...cueIf(sound, "fanfare"))
    },
    CompletedWaitBeforeNextColor: ($, { round }) => {
      if (round !== $.model.round || !$.model.between) {
        return $.model
      }
      const step = $.evolve({
        round: (value) => value + 1,
        between: false,
        misses: 0,
        hint: null,
        wrong: null,
        spoken: (spoken) => spoken + 1
      })
      return step.run(...announce($.props.preferences, $.model.toddler, $.model.index, $.model.seed, round + 1))
    },
    ClickedHint: ($) => {
      const round = currentRound($.model)
      const target = round?.deal.targets[$.model.round]
      if (round === null || target === undefined) {
        return $.model
      }
      const left = objectsLeft(round.deal.colors, $.model.found, target)
      const step = $.evolve({ hint: left[0] ?? null, slips: (slips) => slips + 1 })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedNewColors: ($) => {
      const seed = nextSeed($.model.seed)
      const step = $.evolve({ seed, ...fresh, spoken: (spoken) => spoken + 1 })
      return step.run(
        ...cueIf($.props.preferences.sound, "pop"),
        ...announce($.props.preferences, $.model.toddler, $.model.index, seed, 0)
      )
    },
    ClickedAgain: ($) => {
      const seed = nextSeed($.model.seed)
      const step = $.evolve({ seed, ...fresh, spoken: (spoken) => spoken + 1 })
      return step.run(...announce($.props.preferences, $.model.toddler, $.model.index, seed, 0))
    },
    ClickedNext: ($) => {
      const count = levelsFor($.model.toddler).length
      const index = $.model.upcoming ?? (($.model.index ?? -1) + 1) % count
      const seed = nextSeed($.model.seed)
      const step = $.evolve({ index, seed, ...fresh, spoken: (spoken) => spoken + 1 })
      return step.run(...announce($.props.preferences, $.model.toddler, index, seed, 0))
    },
    ClickedAllLevels: ($) => $.evolve({ index: null, ...fresh }),
    ToggledSound: requestSound(ColorHuntEvents.RequestedPreferences)
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const saved = savedMarks(h.queries.progress)
    const round = currentRound(model)
    return round === null
      ? Picker(
          h,
          model,
          levelsFor(model.toddler),
          (index) => roundOf(model.toddler, index, index + AppConfig.colorHunt.thumbSeed),
          [...doneItems(saved), ...model.solved],
          suggestedIndex(saved),
          text,
          h.props.preferences
        )
      : Playing(h, model, round, h.props.preferences.sound, text, h.props.preferences)
  }
})

export const ColorHuntPage = ColorHuntPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
