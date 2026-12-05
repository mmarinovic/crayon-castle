import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { GameProgressLayer, markLevel, markLevelUp } from "../../commands/mark-game-progress.ts"
import type { MarkGameProgressCommand } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import type { PlayCueCommand } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { SaveSneakyMoodAgeBand, SneakyMoodAgeBandLayer } from "../../commands/save-sneaky-mood-age-band.ts"
import { AppConfig } from "../../config.ts"
import { ShadeColors } from "../../constants/sneaky-shades.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  craftOutcome,
  illusionStrength,
  isVanished,
  makeShadeRound,
  paintFrame,
  roundKindOf,
  roundSeed,
  sessionStars,
  spotOutcome,
  StairOutcomes,
  startDial as dialOf,
  vanishOutcome
} from "../../engine/sneaky-shades.ts"
import type { Outcome, RoundKind, ShadeRound } from "../../engine/sneaky-shades.ts"
import type { AgeBand } from "../../domain/age-band.ts"
import {
  finishRound as finishLevelRound,
  newLevelSession,
  pickAge,
  sessionBand,
  startSession
} from "../../engine/level-session.ts"
import type { StartedLevelSession } from "../../engine/level-session.ts"
import { textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { GetSneakyMoodAgeBand, withRememberedAge } from "../../queries/get-sneaky-mood-age-band.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { CraftStage, DoneStage, LampStage, SpotStage, TwinsStage, VanishStage } from "./components/shade-stages.ts"
import { HeaderBar, Picker } from "./components/trick-picker.ts"
import { ShadePanel } from "./components/shade-panel.ts"
import { SneakyShadesMessage, SneakyShadesModel, TwinDragIds } from "./sneaky-shades-message.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed } from "../../engine/random.ts"
import type { ProgressMark } from "../../domain/progress.ts"

type H = Html.H<SneakyShadesMessage>

const Game = "sneaky-shades" as const
const config = AppConfig.sneakyShades
const ladder = config.ladder

const WaitBeforeNext = Command.make("WaitBeforeNextShade", { args: { round: Schema.Number } }, ({ round }) =>
  Effect.sleep(Duration.millis(config.nextDelayMs)).pipe(
    Effect.as(SneakyShadesMessage.CompletedWaitBeforeNext({ round }))
  )
)

const freshRound = {
  solved: false,
  outcome: null,
  misses: [],
  tries: 0,
  hint: false,
  guess: null,
  joined: false,
  lampPick: null,
  frames: [ShadeColors.frame, ShadeColors.frame],
  side: 0,
  touched: false
} as const

const kindOf = (model: SneakyShadesModel): RoundKind =>
  roundKindOf(model.trick, model.roundLevel, model.round, model.seed, config)

const currentOf = (model: SneakyShadesModel): ShadeRound =>
  makeShadeRound(kindOf(model), roundSeed(model.seed, model.round, config), model.roundLevel, config)

const startDial = (model: SneakyShadesModel): number => dialOf(currentOf(model))

type Step = ReturnType<typeof stepOf>

const stepOf = (model: SneakyShadesModel, saved: ReadonlyArray<ProgressMark>, outcome: Outcome) => {
  const played = finishLevelRound(model, saved, StairOutcomes[outcome], ladder)
  return {
    fields: {
      ...played.session,
      solved: true,
      outcome,
      outcomes: [...model.outcomes, outcome],
      seen: model.seen.includes(kindOf(model)) ? model.seen : [...model.seen, kindOf(model)]
    },
    played
  }
}

const StageFor = (h: H, model: SneakyShadesModel, current: ShadeRound, text: Text) => {
  if (model.screen === "done") {
    return DoneStage(h, model.level ?? model.roundLevel, sessionStars(model.outcomes), text)
  }
  switch (current.kind) {
    case "spot":
      return SpotStage(h, model, current.round, text)
    case "vanish":
      return VanishStage(h, model, current.round, text)
    case "twins":
      return TwinsStage(h, model, current.round, text)
    case "lamp":
      return LampStage(h, model, current.round, text)
    case "craft":
      return CraftStage(h, model, current.round, text)
  }
}

const Playing = (h: H, model: SneakyShadesModel, band: AgeBand, text: Text, preferences: Preferences) => {
  const current = currentOf(model)
  return PanelLayout(h, {
    onDrop: ({ item, target }) => SneakyShadesMessage.DroppedTwin({ item, target }),
    header: [HeaderBar(h, model, band, text, model.screen === "done" ? null : model.roundLevel, preferences)],
    stage: [StageFor(h, model, current, text)],
    side: ShadePanel(h, model, current, text)
  })
}

type Cmd =
  PlayCueCommand | MarkGameProgressCommand | ReturnType<typeof WaitBeforeNext.make> | ReturnType<typeof Celebrate.make>

interface Change {
  readonly fields: Partial<SneakyShadesModel>
  readonly commands: ReadonlyArray<Cmd>
}

const finishRound = (
  model: SneakyShadesModel,
  result: Step,
  extra: Partial<SneakyShadesModel>,
  manual: boolean,
  sound: boolean
): Change => ({
  fields: { ...result.fields, ...extra },
  commands: [
    ...cueIf(sound, result.fields.outcome === "struggle" ? "blip" : "pop"),
    ...markLevelUp(Game, result.played),
    ...(manual ? [] : [WaitBeforeNext.make({ round: model.round })])
  ]
})

const joinTwins = (sound: boolean): Change => ({
  fields: { joined: true, touched: true },
  commands: cueIf(sound, "pop")
})

const nextRound = (model: SneakyShadesModel, sound: boolean): Change => {
  const round = model.round + 1
  if (round >= config.sessionRounds) {
    return {
      fields: { screen: "done", ageOpen: false },
      commands: [Celebrate.make({}), markLevel(Game, model.level ?? model.roundLevel), ...cueIf(sound, "fanfare")]
    }
  }
  const roundLevel = model.level ?? model.roundLevel
  const next = { ...model, ...freshRound, round, roundLevel }
  return { fields: { ...freshRound, round, roundLevel, dial: startDial(next) }, commands: [] }
}

const restartAt = (
  model: SneakyShadesModel,
  session: StartedLevelSession,
  extra: Partial<SneakyShadesModel>
): Partial<SneakyShadesModel> => {
  const seed = nextSeed(model.seed)
  const next = { ...model, ...freshRound, ...extra, ...session, roundLevel: session.level, round: 0, seed }
  return {
    ...freshRound,
    ...extra,
    ...session,
    screen: "play",
    roundLevel: session.level,
    seed,
    round: 0,
    outcomes: [],
    ageOpen: false,
    dial: startDial(next)
  }
}

const reseed = (model: SneakyShadesModel, seed: number): Partial<SneakyShadesModel> => ({
  ...freshRound,
  seed,
  dial: startDial({ ...model, ...freshRound, seed })
})

export const SneakyShadesPageNoDeps = Html.component({
  name: "SneakyShadesPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: SneakyShadesModel,
  message: SneakyShadesMessage,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) },
    band: { query: GetSneakyMoodAgeBand, args: () => ({ game: Game }) }
  },
  restore: (model) => ({ ...model, ageOpen: false })
}).make({
  init: ($) =>
    $.set({
      ...freshRound,
      screen: "pick",
      trick: "mix",
      ...newLevelSession,
      ageOpen: false,
      roundLevel: 1,
      seed: 0,
      round: 0,
      outcomes: [],
      dial: 0.1,
      seen: []
    }).run(rollSeed(SneakyShadesMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve(reseed($.model, seed)),
    ToggledAge: ($) => $.evolve({ ageOpen: !$.model.ageOpen }),
    PickedAge: ($, { band }) => {
      const save = SaveSneakyMoodAgeBand.make({ game: Game, band })
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      return $.model.screen === "pick"
        ? $.evolve({ ...session, ageOpen: false }).run(save)
        : $.evolve(restartAt($.model, session, {})).run(save)
    },
    PickedTrick: ($, { trick }) => {
      const saved = savedMarks($.queries.progress)
      const band = sessionBand(withRememberedAge($.model, $.queries.band), saved, ladder)
      return $.evolve(restartAt($.model, pickAge(band, saved, ladder), { trick })).run(
        ...cueIf($.props.preferences.sound, "pop")
      )
    },
    ClickedAllTricks: ($) => $.evolve({ screen: "pick", ageOpen: false }),
    TappedTile: ($, { index }) => {
      const current = currentOf($.model)
      const sound = $.props.preferences.sound
      if (current.kind !== "spot" || $.model.solved || $.model.misses.includes(index)) {
        return $.model
      }
      if (index !== current.round.oddIndex) {
        const misses = [...$.model.misses, index]
        return $.evolve({ misses, touched: true, hint: $.model.hint || misses.length >= config.hintAfter }).run(
          ...cueIf(sound, "blip")
        )
      }
      const result = stepOf($.model, savedMarks($.queries.progress), spotOutcome($.model.misses.length, $.model.hint))
      const change = finishRound($.model, result, { touched: true }, false, sound)
      return $.evolve(change.fields).run(...change.commands)
    },
    MovedDial: ($, { value }) => ($.model.solved ? $.model : $.evolve({ dial: value, touched: true })),
    ReleasedDial: ($, { value }) => {
      const current = currentOf($.model)
      if (current.kind !== "vanish" || $.model.solved) {
        return $.model
      }
      const tries = $.model.tries + 1
      if (!isVanished(current.round, value)) {
        return $.evolve({ dial: value, tries, touched: true, hint: $.model.hint || tries > config.hintAfter })
      }
      const result = stepOf(
        $.model,
        savedMarks($.queries.progress),
        vanishOutcome(tries, $.model.hint, config.vanishCleanTries)
      )
      const change = finishRound(
        $.model,
        result,
        { dial: value, tries, touched: true },
        false,
        $.props.preferences.sound
      )
      return $.evolve(change.fields).run(...change.commands)
    },
    PickedGuess: ($, { guess }) => {
      const current = currentOf($.model)
      if (current.kind !== "twins" || $.model.guess !== null) {
        return $.model
      }
      const right = (guess === "same") === current.round.same
      const result = stepOf($.model, savedMarks($.queries.progress), right ? "success" : "neutral")
      const change = finishRound($.model, result, { guess, touched: true }, true, $.props.preferences.sound)
      return $.evolve(change.fields).run(...change.commands)
    },
    DroppedTwin: ($, { item, target }) => {
      const ready = $.model.guess !== null && !$.model.joined
      const from = TwinDragIds.parse(item)
      const to = TwinDragIds.parse(target)
      const valid = from !== null && to !== null && from !== to
      if (!ready || !valid) {
        return $.model
      }
      const change = joinTwins($.props.preferences.sound)
      return $.evolve(change.fields).run(...change.commands)
    },
    ClickedJoin: ($) => {
      if ($.model.guess === null || $.model.joined) {
        return $.model
      }
      const change = joinTwins($.props.preferences.sound)
      return $.evolve(change.fields).run(...change.commands)
    },
    PickedLamp: ($, { index }) => {
      const current = currentOf($.model)
      if (current.kind !== "lamp" || $.model.lampPick !== null) {
        return $.model
      }
      const result = stepOf(
        $.model,
        savedMarks($.queries.progress),
        index === current.round.answer ? "success" : "struggle"
      )
      const change = finishRound($.model, result, { lampPick: index, touched: true }, true, $.props.preferences.sound)
      return $.evolve(change.fields).run(...change.commands)
    },
    PickedFrameSide: ($, { side }) =>
      $.model.solved
        ? $.model
        : $.evolve({ side: side === 1 ? 1 : 0, touched: true }).run(...cueIf($.props.preferences.sound, "blip")),
    PickedFrameColor: ($, { color }) => {
      const current = currentOf($.model)
      if (current.kind !== "craft" || $.model.solved) {
        return $.model
      }
      const [left, right] = paintFrame($.model.frames, $.model.side, color, ShadeColors.frame)
      const tries = $.model.tries + 1
      const moved = { frames: [left, right], tries, touched: true, side: $.model.side === 0 ? 1 : 0 }
      if (illusionStrength(current.round.center, left, right, config.contrastPull) < current.round.goal) {
        return $.evolve(moved).run(...cueIf($.props.preferences.sound, "blip"))
      }
      const result = stepOf(
        $.model,
        savedMarks($.queries.progress),
        craftOutcome(tries, $.model.hint, config.craftCleanTries)
      )
      const change = finishRound($.model, result, { ...moved, joined: true }, true, $.props.preferences.sound)
      return $.evolve(change.fields).run(...change.commands)
    },
    ClickedHint: ($) => $.evolve({ hint: true, touched: true }).run(...cueIf($.props.preferences.sound, "blip")),
    ClickedNext: ($) => {
      const change = nextRound($.model, $.props.preferences.sound)
      return $.evolve(change.fields).run(...change.commands)
    },
    ClickedSkip: ($) => $.evolve(reseed($.model, nextSeed($.model.seed))),
    CompletedWaitBeforeNext: ($, { round }) => {
      if ($.model.round !== round || !$.model.solved || $.model.screen !== "play") {
        return $.model
      }
      const change = nextRound($.model, $.props.preferences.sound)
      return $.evolve(change.fields).run(...change.commands)
    },
    ClickedPlayAgain: ($) =>
      $.evolve(
        restartAt(
          $.model,
          {
            ...startSession(withRememberedAge($.model, $.queries.band), savedMarks($.queries.progress), ladder),
            wins: 0,
            struggles: 0
          },
          {}
        )
      )
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const band = sessionBand(withRememberedAge(model, h.queries.band), savedMarks(h.queries.progress), ladder)
    return model.screen === "pick"
      ? Picker(h, model, band, text, h.props.preferences)
      : Playing(h, model, band, text, h.props.preferences)
  }
})

export const SneakyShadesPage = SneakyShadesPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer, SneakyMoodAgeBandLayer))
)
