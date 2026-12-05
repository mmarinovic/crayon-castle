import type { Array as Arr } from "effect"
import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Layer, Schema, Duration } from "effect"
import { AsyncResult } from "effect/reactivity"
import { GameProgressLayer, markLevel } from "../../commands/mark-game-progress.ts"
import type { MarkGameProgressCommand } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import type { PlayCueCommand } from "../../commands/play-cue.ts"
import { AppConfig } from "../../config.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  finishRound,
  newLevelSession,
  pickAge,
  sessionBand,
  sessionLevel,
  startSession
} from "../../engine/level-session.ts"
import type { StartedLevelSession } from "../../engine/level-session.ts"
import { judgeRound, levelAt } from "../../engine/staircase.ts"
import { addPick, canHideAt, clueAt, dealRound, pathTap } from "../../engine/treasure-map.ts"
import type { TreasureLevel, TreasureRound } from "../../engine/treasure-map.ts"
import { fill, plural, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { HasVoice } from "../../queries/has-voice.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import { RailLayout, stageArea } from "../../components/game-kit/rail-layout.ts"
import { TreasureMapEvents, TreasureMapMessage, TreasureMapModel } from "./treasure-map-message.ts"
import { DoneCard, FoundCard, PassCard, StartCard, TreasureStatus } from "./components/treasure-cards.ts"
import { TreasureHeader, TreasureRail } from "./components/treasure-controls.ts"
import { TreasureScene } from "./components/treasure-scene.ts"
import type { BoardState } from "./components/treasure-scene.ts"
import { whereText } from "./components/treasure-words.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed, seededRandom } from "../../engine/random.ts"
import { PromptBar } from "../../components/game-kit/session-cards.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { requestSound } from "../../components/game-kit/sound-toggle.ts"

const Game = "treasure-map" as const
const config = AppConfig.treasureMap
const ladder = config.ladder
const Levels: Arr.NonEmptyReadonlyArray<TreasureLevel> = config.levels

const WaitForRound = Command.make("WaitForTreasureRound", { args: { round: Schema.Number } }, ({ round }) =>
  Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
    Effect.as(TreasureMapMessage.CompletedRoundWait({ round }))
  )
)

type TreasureCommand =
  | ReturnType<typeof SpeakWords.make>
  | PlayCueCommand
  | MarkGameProgressCommand
  | ReturnType<typeof Celebrate.make>
  | ReturnType<typeof WaitForRound.make>

interface Plan {
  readonly model: TreasureMapModel
  readonly commands: ReadonlyArray<TreasureCommand>
}

interface Env {
  readonly text: Text
  readonly sound: boolean
  readonly voice: boolean
  readonly saved: ReadonlyArray<ProgressMark>
}

const levelOf = (level: number): TreasureLevel => levelAt(Levels, level)

const roundOf = (level: number, seed: number): TreasureRound => dealRound(levelOf(level), seededRandom(seed))

const askLine = (text: Text, level: number, round: TreasureRound): string => {
  const strings = text.strings.games[Game]
  const ask = levelOf(level).task === "path" ? strings.askPath : strings.askFind
  return round.turn === 0 ? ask : `${strings.askTurned} ${ask}`
}

const freshRound = {
  picks: [],
  walked: 1,
  mistakes: 0,
  hints: 0,
  solved: false,
  hidden: null,
  marked: null
} as const

const startRound = (model: TreasureMapModel, session: StartedLevelSession, env: Env): Plan => {
  const seed = nextSeed(model.seed)
  const round = roundOf(session.level, seed)
  const said = askLine(env.text, session.level, round)
  return {
    model: {
      ...model,
      ...freshRound,
      phase: "playing",
      mode: "find",
      step: "hide",
      ...session,
      seed,
      round: model.round + 1,
      said
    },
    commands: [markLevel(Game, session.level)]
  }
}

const startHide = (
  model: TreasureMapModel,
  session: StartedLevelSession,
  hider: "child" | "grownUp",
  env: Env
): Plan => {
  const said = env.text.strings.games[Game].askHide
  return {
    model: {
      ...model,
      ...freshRound,
      phase: "playing",
      mode: "hide",
      step: "hide",
      hider,
      ...session,
      seed: nextSeed(model.seed),
      round: model.round + 1,
      said
    },
    commands: [...cueIf(env.sound, "pop")]
  }
}

const solve = (model: TreasureMapModel, env: Env, line: string): Plan => {
  const played = finishRound(model, env.saved, judgeRound(model.mistakes, ladder), ladder)
  const change = played.move === "stay" ? "same" : played.move
  return {
    model: { ...model, ...played.session, solved: true, played: model.played + 1, change, said: line },
    commands: [
      ...cueIf(env.sound, "pop"),
      markLevel(Game, played.session.level),
      Celebrate.make({}),
      WaitForRound.make({ round: model.round })
    ]
  }
}

const wrongTap = (model: TreasureMapModel, round: TreasureRound, cell: number, env: Env, line: string): Plan => {
  const mistakes = model.mistakes + 1
  const strings = env.text.strings.games[Game]
  const helped = mistakes >= config.hintAfter
  const said = helped ? `${line} ${fill(strings.clue, { where: whereText(env.text, round.clue) })}` : line
  return {
    model: {
      ...model,
      picks: addPick(model.picks, cell),
      mistakes,
      hints: helped ? Math.max(model.hints, 1) : model.hints,
      said
    },
    commands: [...cueIf(env.sound, "blip")]
  }
}

const tapFind = (model: TreasureMapModel, round: TreasureRound, cell: number, env: Env): Plan => {
  const strings = env.text.strings.games[Game]
  if (cell === round.treasure) {
    return solve(model, env, fill(strings.foundIt, { where: whereText(env.text, round.clue) }))
  }
  return wrongTap(model, round, cell, env, strings.notHere)
}

const tapPath = (model: TreasureMapModel, round: TreasureRound, cell: number, env: Env): Plan | null => {
  const strings = env.text.strings.games[Game]
  switch (pathTap(round.path, model.walked, cell)) {
    case "arrived":
      return solve(
        { ...model, walked: model.walked + 1 },
        env,
        `${strings.walked} ${fill(strings.foundIt, { where: whereText(env.text, round.clue) })}`
      )
    case "step":
      return { model: { ...model, walked: model.walked + 1 }, commands: cueIf(env.sound, "blip") }
    case "walked":
      return null
    case "wrong":
      return wrongTap(model, round, cell, env, strings.stepAgain)
  }
}

const tapHide = (model: TreasureMapModel, round: TreasureRound, cell: number, env: Env): Plan | null => {
  const strings = env.text.strings.games[Game]
  if (model.step === "hide" || model.step === "mark") {
    if (!canHideAt(round.garden, cell)) {
      return { model, commands: cueIf(env.sound, "blip") }
    }
    return {
      model: { ...model, step: "mark", hidden: cell, marked: null, said: strings.askMark },
      commands: [...cueIf(env.sound, "pop")]
    }
  }
  if (model.step !== "seek" || model.hidden === null) {
    return null
  }
  if (cell === model.hidden) {
    const clue = clueAt(round, cell)
    const line = clue === null ? strings.marked : fill(strings.foundIt, { where: whereText(env.text, clue) })
    return {
      model: { ...model, step: "found", said: line },
      commands: [...cueIf(env.sound, "fanfare"), Celebrate.make({})]
    }
  }
  const clue = clueAt(round, model.hidden)
  const mistakes = model.mistakes + 1
  const line =
    mistakes >= config.hintAfter && clue !== null
      ? `${strings.notHere} ${fill(strings.clue, { where: whereText(env.text, clue) })}`
      : strings.notHere
  return {
    model: { ...model, mistakes, picks: addPick(model.picks, cell), said: line },
    commands: [...cueIf(env.sound, "blip")]
  }
}

const envOf = (
  props: { readonly preferences: Preferences },
  queries: {
    readonly voice: AsyncResult.AsyncResult<boolean, unknown>
    readonly progress: AsyncResult.AsyncResult<ReadonlyArray<ProgressMark>, unknown>
  }
): Env => ({
  text: textFor(props.preferences.language),
  sound: props.preferences.sound,
  voice: AsyncResult.getOrElse(queries.voice, () => false),
  saved: savedMarks(queries.progress)
})

export const TreasureMapPageNoDeps = Html.component({
  name: "TreasureMapPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: TreasureMapModel,
  message: TreasureMapMessage,
  events: TreasureMapEvents,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) },
    voice: { query: HasVoice, args: ({ props }) => ({ language: props.preferences.language }) }
  },
  restore: (model) => ({ ...model, phase: "ready" as const, solved: false })
}).make({
  init: ($) =>
    $.set({
      phase: "ready",
      mode: "find",
      step: "hide",
      hider: "child",
      ...newLevelSession,
      seed: 0,
      round: 0,
      played: 0,
      change: "same",
      said: "",
      ...freshRound
    }).run(rollSeed(TreasureMapMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ seed }),
    ClickedBack: ($) => $.emit(TreasureMapEvents.RequestedBack()),
    ClickedPlay: ($) => {
      const env = envOf($.props, $.queries)
      const session = startSession($.model, env.saved, ladder)
      const plan = startRound({ ...$.model, played: 0, change: "same" }, session, env)
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedHideMode: ($) => {
      const env = envOf($.props, $.queries)
      const plan = startHide($.model, startSession($.model, env.saved, ladder), "child", env)
      return $.set(plan.model).run(...plan.commands)
    },
    PickedAge: ($, { band }) => {
      const env = envOf($.props, $.queries)
      const session = pickAge(band, env.saved, ladder)
      if ($.model.phase !== "playing") {
        return $.set({ ...$.model, ...session, phase: "ready" }).run(...cueIf(env.sound, "blip"))
      }
      const plan =
        $.model.mode === "hide"
          ? startHide($.model, session, $.model.hider, env)
          : startRound({ ...$.model, played: 0 }, session, env)
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedCell: ($, { cell }) => {
      const model = $.model
      if (model.phase !== "playing" || model.solved || model.level === null) {
        return model
      }
      const env = envOf($.props, $.queries)
      const round = roundOf(model.level, model.seed)
      const plan =
        model.mode === "hide"
          ? tapHide(model, round, cell, env)
          : levelOf(model.level).task === "path"
            ? tapPath(model, round, cell, env)
            : tapFind(model, round, cell, env)
      return plan === null ? model : $.set(plan.model).run(...plan.commands)
    },
    ClickedMapCell: ($, { cell }) => {
      const model = $.model
      if (model.mode !== "hide" || model.step !== "mark" || model.hidden === null) {
        return model
      }
      const env = envOf($.props, $.queries)
      const strings = env.text.strings.games[Game]
      if (cell === model.hidden) {
        const line = `${strings.marked} ${model.hider === "child" ? strings.pass : strings.passGrownUp}`
        return $.set({ ...model, marked: cell, step: "pass", said: line }).run(...cueIf(env.sound, "pop"))
      }
      return $.set({ ...model, marked: null, mistakes: model.mistakes + 1, said: strings.markAgain }).run(
        ...cueIf(env.sound, "blip")
      )
    },
    ClickedReady: ($) => {
      const model = $.model
      if (model.mode !== "hide" || model.step !== "pass") {
        return model
      }
      const env = envOf($.props, $.queries)
      const strings = env.text.strings.games[Game]
      const line = model.hider === "child" ? strings.askSeekGrownUp : strings.askSeekChild
      return $.set({ ...model, step: "seek", picks: [], mistakes: 0, said: line })
    },
    ClickedSwap: ($) => {
      const model = $.model
      const env = envOf($.props, $.queries)
      const plan = startHide(
        model,
        startSession(model, env.saved, ladder),
        model.hider === "child" ? "grownUp" : "child",
        env
      )
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedHint: ($) => {
      const model = $.model
      if (
        model.phase !== "playing" ||
        model.mode !== "find" ||
        model.solved ||
        model.level === null ||
        model.hints >= config.maxHints
      ) {
        return model
      }
      const env = envOf($.props, $.queries)
      const round = roundOf(model.level, model.seed)
      const strings = env.text.strings.games[Game]
      const line =
        levelOf(model.level).task === "path"
          ? strings.stepAgain
          : fill(strings.clue, { where: whereText(env.text, round.clue) })
      return $.set({ ...model, hints: model.hints + 1, mistakes: model.mistakes + 1, said: line }).run(
        ...cueIf(env.sound, "blip")
      )
    },
    ClickedSpeak: ($) => {
      const env = envOf($.props, $.queries)
      return $.model.said === ""
        ? $.model
        : $.set($.model).run(
            ...(env.voice && env.sound
              ? [
                  SpeakWords.make({
                    delay: Duration.millis(config.speakDelayMs),
                    words: $.model.said,
                    language: env.text.language
                  })
                ]
              : [])
          )
    },
    ClickedNewMap: ($) => {
      const model = $.model
      if (model.phase !== "playing") {
        return model
      }
      const env = envOf($.props, $.queries)
      const session = startSession(model, env.saved, ladder)
      const plan = model.mode === "hide" ? startHide(model, session, model.hider, env) : startRound(model, session, env)
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedNext: ($) => {
      const env = envOf($.props, $.queries)
      const plan = startRound({ ...$.model, played: 0, change: "same" }, startSession($.model, env.saved, ladder), env)
      return $.set(plan.model).run(...plan.commands)
    },
    ToggledSound: requestSound(TreasureMapEvents.RequestedPreferences),
    CompletedRoundWait: ($, { round }) => {
      const model = $.model
      if (round !== model.round || !model.solved) {
        return model
      }
      const env = envOf($.props, $.queries)
      if (model.played >= config.roundsPerSession) {
        const strings = env.text.strings.games[Game]
        const line = plural(env.text, strings.won, model.played)
        return $.set({ ...model, phase: "done", said: line }).run(...cueIf(env.sound, "fanfare"), Celebrate.make({}))
      }
      const plan = startRound(model, startSession(model, env.saved, ladder), env)
      return $.set(plan.model).run(...plan.commands)
    }
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const saved = savedMarks(h.queries.progress)
    const band = sessionBand(model, saved, ladder)
    const level = sessionLevel(model, saved, ladder)
    const round = roundOf(level, model.seed)
    const state: BoardState = { round, level: levelOf(level), model, text }
    const sound = h.props.preferences.sound
    const voice = h.props.preferences.voice && AsyncResult.getOrElse(h.queries.voice, () => false)
    const playing = model.phase === "playing"
    const hideMode = model.mode === "hide"
    return RailLayout(h).children(
      TreasureHeader(h, band, text),
      h.div.class(stageArea, "flex flex-col gap-2.5 compact:gap-2").children(
        TreasureStatus(h, model, level, text),
        playing &&
          model.said !== "" &&
          PromptBar(h, {
            said: model.said,
            turned: round.turn !== 0 && !hideMode ? text.strings.games[Game].turned : undefined,
            speak:
              voice && sound
                ? { label: text.strings.games[Game].speak, message: TreasureMapMessage.ClickedSpeak() }
                : null
          }),
        h.div
          .class("relative flex-1 min-h-0 flex flex-col")
          .attrs({
            "data-treasure": String(round.treasure),
            "data-path": round.path.join(","),
            "data-walked": String(model.walked),
            "data-step": hideMode ? model.step : levelOf(level).task,
            "data-hidden": model.hidden === null ? "" : String(model.hidden)
          })
          .children(
            TreasureScene(h, state),
            model.phase === "ready" && StartCard(h, text),
            model.phase === "done" && DoneCard(h, model, text),
            playing && hideMode && model.step === "pass" && PassCard(h, model, text),
            playing && hideMode && model.step === "found" && FoundCard(h, model, text)
          )
      ),
      TreasureRail(h, model, text, sound)
    )
  }
})

export const TreasureMapPage = TreasureMapPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
