import type { Array as Arr } from "effect"
import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { GameProgressLayer, markLevel } from "../../commands/mark-game-progress.ts"
import type { MarkGameProgressCommand } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import type { PlayCueCommand } from "../../commands/play-cue.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AppConfig } from "../../config.ts"
import { RoadTokenStarts } from "../../constants/rainbow-road.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  finishRound,
  newLevelSession,
  pickAge,
  sessionBand,
  sessionLevel,
  startSession
} from "../../engine/level-session.ts"
import { nextSeed, randomInt, seededRandom } from "../../engine/random.ts"
import { judgeRound, levelAt } from "../../engine/staircase.ts"
import { NoDrops, addDrop } from "../../engine/mix.ts"
import type { Drops } from "../../engine/mix.ts"
import {
  castleOf,
  destination,
  isHuman,
  judgeTap,
  landingAt,
  nextTurn,
  paintRoad,
  rollDice,
  spinAngle,
  sumOf
} from "../../engine/rainbow-road.ts"
import type { RoadLevel } from "../../engine/rainbow-road.ts"
import { textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { HasVoice } from "../../queries/has-voice.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import { PlayRail, RailButton, RailDivider, RailLayout, stageArea } from "../../components/game-kit/rail-layout.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { SoundRailButton, requestSound } from "../../components/game-kit/sound-toggle.ts"
import { RainbowRoadMessage, RainbowRoadModel, WaitKind } from "./rainbow-road-message.ts"
import type { Mode } from "./rainbow-road-message.ts"
import { PickPanel } from "./components/road-pick.ts"
import { PlayArea } from "./components/road-play.ts"
import { tokenColor } from "./components/road-players.ts"
import { currentPrompt } from "./components/road-words.ts"

const Game = "rainbow-road" as const
const Config = AppConfig.rainbowRoad
const ladder = Config.ladder
const Levels: Arr.NonEmptyReadonlyArray<RoadLevel> = Config.levels

export const RainbowRoadEvents = UiSchema.TaggedEnum({
  RequestedBack: {},
  RequestedPreferences: { preferences: Preferences }
})

const WaitOnRoad = Command.make(
  "WaitOnRoad",
  { args: { ms: Schema.Number, kind: WaitKind, step: Schema.Number } },
  ({ ms, kind, step }) =>
    Effect.sleep(Duration.millis(ms)).pipe(Effect.as(RainbowRoadMessage.CompletedRoadWait({ kind, step })))
)

type RoadCommand =
  | ReturnType<typeof WaitOnRoad.make>
  | ReturnType<typeof SpeakWords.make>
  | PlayCueCommand
  | MarkGameProgressCommand
  | ReturnType<typeof Celebrate.make>

interface Plan {
  readonly model: RainbowRoadModel
  readonly commands: ReadonlyArray<RoadCommand>
}

interface Env {
  readonly sound: boolean
  readonly voice: boolean
  readonly text: Text
  readonly saved: ReadonlyArray<ProgressMark>
}

const levelOf = (level: number): RoadLevel => levelAt(Levels, level)

const say = (env: Env, line: string): ReadonlyArray<RoadCommand> =>
  env.sound && env.voice && line !== ""
    ? [
        SpeakWords.make({
          delay: Duration.millis(Config.speakDelayMs),
          words: line,
          language: env.text.language
        })
      ]
    : []

const wait = (ms: number, kind: WaitKind, step: number): RoadCommand => WaitOnRoad.make({ ms, kind, step })

const drops = (start: Partial<Drops>): Drops => ({ ...NoDrops, ...start })

const roundLevelOf = (model: RainbowRoadModel, saved: ReadonlyArray<ProgressMark>): number =>
  model.roundLevel ?? sessionLevel(model, saved, ladder)

const roadOf = (model: RainbowRoadModel, saved: ReadonlyArray<ProgressMark>): RoadLevel =>
  levelOf(roundLevelOf(model, saved))

const startGame = (model: RainbowRoadModel, mode: Mode, saved: ReadonlyArray<ProgressMark>): Plan => {
  const session = startSession(model, saved, ladder)
  const road = levelOf(session.level)
  const started: RainbowRoadModel = {
    ...model,
    ...session,
    phase: "playing",
    mode,
    roundLevel: session.level,
    change: "same",
    positions: [0, 0],
    tokens: RoadTokenStarts.map(drops),
    paint: Array.from({ length: road.squares }, () => null),
    turn: 0,
    roll: [],
    target: 0,
    mistakes: 0,
    missed: null,
    hops: 0,
    winner: 0
  }
  const begun = beginTurn(started)
  return {
    model: begun.model,
    commands: [...begun.commands, markLevel(Game, session.level)]
  }
}

const beginTurn = (model: RainbowRoadModel): Plan => {
  const step = model.step + 1
  const next: RainbowRoadModel = { ...model, stage: "spin", glow: false, missed: null, step }
  return {
    model: next,
    commands: isHuman(model.mode, model.turn) ? [] : [wait(Config.knightThinkMs, "think", step)]
  }
}

const spin = (model: RainbowRoadModel, env: Env): Plan => {
  const level = roadOf(model, env.saved)
  const roll = rollDice(level, seededRandom(model.seed))
  const position = model.positions[model.turn] ?? 0
  const step = model.step + 1
  const spinner = level.face === "spinner"
  return {
    model: {
      ...model,
      stage: "spinning",
      roll,
      rolls: model.rolls + 1,
      seed: nextSeed(model.seed),
      target: destination(position, sumOf(roll), level.squares),
      angle: spinner ? spinAngle(model.angle, roll[0] ?? 1, level.faces, Config.spinTurns) : model.angle,
      step
    },
    commands: [wait(spinner ? Config.spinMs : Config.rollMs, "spun", step), ...cueIf(env.sound, "blip")]
  }
}

const afterSpun = (model: RainbowRoadModel): Plan => {
  const human = isHuman(model.mode, model.turn)
  const step = model.step + 1
  return {
    model: { ...model, stage: human ? "hop" : "auto", step },
    commands: [wait(human ? Config.hintAfterMs : Config.knightHopMs * 2, human ? "hint" : "hop", step)]
  }
}

const finish = (model: RainbowRoadModel, env: Env): Plan => {
  const played = finishRound(model, env.saved, judgeRound(model.mistakes, ladder), ladder)
  return {
    model: {
      ...model,
      ...played.session,
      phase: "done",
      stage: "landing",
      winner: model.turn,
      change: played.move === "stay" ? "same" : played.move,
      away: randomInt(seededRandom(model.seed), 0, 2),
      seed: nextSeed(model.seed),
      step: model.step + 1
    },
    commands: [markLevel(Game, played.session.level), Celebrate.make({}), ...cueIf(env.sound, "fanfare")]
  }
}

const land = (model: RainbowRoadModel, env: Env): Plan => {
  const level = roadOf(model, env.saved)
  const position = model.positions[model.turn] ?? 0
  if (position >= castleOf(level)) {
    return finish(model, env)
  }
  const step = model.step + 1
  const landing = landingAt(level, position)
  if (landing.kind === "pot") {
    return {
      model: {
        ...model,
        stage: "landing",
        step,
        tokens: model.tokens.map((token, index) =>
          index === model.turn ? addDrop(token, landing.pigment, Number.MAX_SAFE_INTEGER) : token
        )
      },
      commands: [wait(Config.landMs * 2, "land", step), ...cueIf(env.sound, "pop")]
    }
  }
  if (landing.kind === "jump") {
    return {
      model: {
        ...model,
        stage: "landing",
        step,
        positions: model.positions.map((value, index) => (index === model.turn ? landing.to : value)),
        paint: paintRoad(model.paint, position, landing.to, tokenColor(model, model.turn))
      },
      commands: [wait(Config.jumpMs, "land", step), ...cueIf(env.sound, "pop")]
    }
  }
  return { model: { ...model, stage: "landing", step }, commands: [wait(Config.landMs, "land", step)] }
}

const hopTo = (model: RainbowRoadModel, square: number, env: Env): Plan => {
  const from = model.positions[model.turn] ?? 0
  const human = isHuman(model.mode, model.turn)
  const moved: RainbowRoadModel = {
    ...model,
    positions: model.positions.map((value, index) => (index === model.turn ? square : value)),
    paint: paintRoad(model.paint, from, square, tokenColor(model, model.turn)),
    hops: model.hops + (human ? square - from : 0),
    missed: null
  }
  if (square >= model.target) {
    const landed = land(moved, env)
    return { model: landed.model, commands: [...cueIf(env.sound, "pop"), ...landed.commands] }
  }
  if (!human) {
    const step = model.step + 1
    return { model: { ...moved, step }, commands: [wait(Config.knightHopMs, "hop", step)] }
  }
  return { model: moved, commands: [...cueIf(env.sound, "pop")] }
}

const afterWait = (model: RainbowRoadModel, kind: WaitKind, env: Env): Plan | null => {
  switch (kind) {
    case "think":
      return model.stage === "spin" && !isHuman(model.mode, model.turn) ? spin(model, env) : null
    case "spun":
      return model.stage === "spinning" ? afterSpun(model) : null
    case "hop":
      return model.stage === "auto" ? hopTo(model, (model.positions[model.turn] ?? 0) + 1, env) : null
    case "hint":
      return model.stage === "hop" ? { model: { ...model, glow: true }, commands: [] } : null
    case "land":
      return model.stage === "landing" && model.phase === "playing"
        ? beginTurn({ ...model, turn: nextTurn(model.turn, model.positions.length) })
        : null
  }
}

const envOf = ($: {
  readonly props: { readonly preferences: Preferences }
  readonly queries: {
    readonly voice: AsyncResult.AsyncResult<boolean, unknown>
    readonly progress: AsyncResult.AsyncResult<ReadonlyArray<ProgressMark>, unknown>
  }
}): Env => ({
  sound: $.props.preferences.sound,
  voice: AsyncResult.getOrElse($.queries.voice, () => false),
  text: textFor($.props.preferences.language),
  saved: savedMarks($.queries.progress)
})

export const RainbowRoadPageNoDeps = Html.component({
  name: "RainbowRoadPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: RainbowRoadModel,
  message: RainbowRoadMessage,
  events: RainbowRoadEvents,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) },
    voice: { query: HasVoice, args: ({ props }) => ({ language: props.preferences.language }) }
  },
  restore: (model) => ({ ...model, phase: "pick" as const, stage: "spin" as const })
}).make({
  init: ($) =>
    $.set({
      phase: "pick",
      mode: "knight",
      ...newLevelSession,
      roundLevel: null,
      change: "same",
      positions: [0, 0],
      tokens: RoadTokenStarts.map(drops),
      paint: [],
      turn: 0,
      stage: "spin",
      roll: [],
      rolls: 0,
      target: 0,
      angle: 0,
      step: 0,
      mistakes: 0,
      missed: null,
      missKey: 0,
      glow: false,
      hops: 0,
      winner: 0,
      away: 0,
      seed: 0
    }).run(rollSeed(RainbowRoadMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ seed }),
    ClickedBack: ($) => $.emit(RainbowRoadEvents.RequestedBack()),
    PickedAge: ($, { band }) => {
      const env = envOf($)
      const reset = { ...$.model, ...pickAge(band, env.saved, ladder), roundLevel: null }
      if ($.model.phase !== "playing") {
        return $.set({ ...reset, phase: "pick" }).run(...cueIf(env.sound, "pop"))
      }
      const plan = startGame(reset, $.model.mode, env.saved)
      return $.set(plan.model).run(...plan.commands)
    },
    PickedMode: ($, { mode }) => {
      const env = envOf($)
      const plan = startGame($.model, mode, env.saved)
      return $.set(plan.model).run(...plan.commands, ...cueIf(env.sound, "pop"))
    },
    ClickedSpinner: ($) => {
      if ($.model.phase !== "playing" || $.model.stage !== "spin" || !isHuman($.model.mode, $.model.turn)) {
        return $.model
      }
      const plan = spin($.model, envOf($))
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedSquare: ($, { square }) => {
      const model = $.model
      if (model.phase !== "playing" || model.stage !== "hop" || !isHuman(model.mode, model.turn)) {
        return model
      }
      const env = envOf($)
      const position = model.positions[model.turn] ?? 0
      const result = judgeTap(position, model.target, square)
      if (result === "miss") {
        return $.set({
          ...model,
          mistakes: model.mistakes + 1,
          missed: square,
          missKey: model.missKey + 1,
          glow: true
        }).run(...cueIf(env.sound, "blip"))
      }
      const plan = hopTo(model, result === "hop" ? position + 1 : model.target, env)
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedSpeak: ($) => {
      const env = envOf($)
      return $.set($.model).run(
        ...say(env, currentPrompt($.model, roadOf($.model, env.saved), env.text)),
        ...cueIf(env.sound, "blip")
      )
    },
    ClickedPlayAgain: ($) => {
      const plan = startGame($.model, $.model.mode, savedMarks($.queries.progress))
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedNewPlayers: ($) =>
      $.set({
        ...$.model,
        phase: "pick",
        roundLevel: null,
        step: $.model.step + 1
      }).run(...cueIf(envOf($).sound, "pop")),
    ToggledSound: requestSound(RainbowRoadEvents.RequestedPreferences),
    CompletedRoadWait: ($, { kind, step }) => {
      if ($.model.phase !== "playing" || step !== $.model.step) {
        return $.model
      }
      const plan = afterWait($.model, kind, envOf($))
      return plan === null ? $.model : $.set(plan.model).run(...plan.commands)
    }
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games[Game]
    const saved = savedMarks(h.queries.progress)
    const level = roundLevelOf(model, saved)
    const sound = h.props.preferences.sound
    const speaker = sound && h.props.preferences.voice && AsyncResult.getOrElse(h.queries.voice, () => false)
    return RailLayout(h).children(
      h.div.class("[grid-area:head] flex items-center gap-3 min-w-0").children(
        h.div.class("flex-1 min-w-0").children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name
          })
        ),
        AgeChip(h, {
          variant: "cycle",
          look: "label",
          band: sessionBand(model, saved, ladder),
          label: strings.ageLabel,
          short: strings.age,
          pick: (band) => RainbowRoadMessage.PickedAge({ band })
        })
      ),
      h.div
        .class(stageArea)
        .children(
          model.phase === "pick"
            ? PickPanel(h, text, speaker)
            : PlayArea(h, model, level, levelOf(level), text, speaker)
        ),
      PlayRail(h).children(
        RailButton(h, {
          icon: "players",
          label: strings.newPlayers,
          message: RainbowRoadMessage.ClickedNewPlayers(),
          disabled: model.phase === "pick"
        }),
        RailDivider(h),
        SoundRailButton(h, { sound, text, toggled: RainbowRoadMessage.ToggledSound })
      )
    )
  }
})

export const RainbowRoadPage = RainbowRoadPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
