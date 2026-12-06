import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { GameProgressLayer, markLevel } from "../../commands/mark-game-progress.ts"
import type { MarkGameProgressCommand } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import type { PlayCueCommand } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { GameHeader } from "../../components/game-header.ts"
import { OrientedLayout } from "../../components/oriented.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { RailLayout, stageArea } from "../../components/game-kit/rail-layout.ts"
import { PromptBar } from "../../components/game-kit/session-cards.ts"
import { requestSound } from "../../components/game-kit/sound-toggle.ts"
import { PuppetIds } from "../../constants/shadow-puppets.ts"
import { Preferences } from "../../domain/preferences.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import {
  finishRound,
  newLevelSession,
  pickAge,
  sessionBand,
  sessionLevel,
  startSession
} from "../../engine/level-session.ts"
import type { StartedLevelSession } from "../../engine/level-session.ts"
import { nextSeed, seededRandom } from "../../engine/random.ts"
import {
  White,
  dealChallenge,
  dragScene,
  grabAt,
  reached,
  showLamps,
  toggleLight
} from "../../engine/shadow-puppets.ts"
import type { Challenge } from "../../engine/shadow-puppets.ts"
import { judgeRound, levelAt } from "../../engine/staircase.ts"
import { plural, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { HasVoice } from "../../queries/has-voice.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { LampChips } from "./components/lamp-chips.ts"
import { PuppetStage } from "./components/puppet-stage.ts"
import { ShadowStatus } from "./components/shadow-status.ts"
import { ShadowDone, ShadowReady } from "./components/shadow-cards.ts"
import { ShadowRail } from "./components/shadow-rail.ts"
import { askOf, explainOf, hintOf } from "./components/shadow-words.ts"
import {
  Game,
  ShadowPuppetsEvents,
  ShadowPuppetsMessage,
  ShadowPuppetsModel,
  arenaOf,
  canMove,
  config,
  outlineOf,
  sceneOf
} from "./shadow-puppets-message.ts"
import type { Layout } from "./shadow-puppets-message.ts"

const ladder = config.ladder

const Tick = Command.make(
  "TickShadowPuppets",
  { args: { count: Schema.Number, frame: Schema.Number } },
  ({ count, frame }) =>
    Effect.sleep(Duration.millis(config.frameMs)).pipe(Effect.as(ShadowPuppetsMessage.Ticked({ count, frame })))
)

export const WaitNext = Command.make("WaitShadowNext", { args: { count: Schema.Number } }, ({ count }) =>
  Effect.sleep(Duration.millis(config.nextDelayMs)).pipe(
    Effect.as(ShadowPuppetsMessage.CompletedWait({ count, step: "next" }))
  )
)

export const WaitSlow = Command.make("WaitShadowSlow", { args: { count: Schema.Number } }, ({ count }) =>
  Effect.sleep(Duration.millis(config.slowAfterMs)).pipe(
    Effect.as(ShadowPuppetsMessage.CompletedWait({ count, step: "slow" }))
  )
)

type ShadowCommand =
  | ReturnType<typeof SpeakWords.make>
  | PlayCueCommand
  | MarkGameProgressCommand
  | ReturnType<typeof Celebrate.make>
  | ReturnType<typeof Tick.make>
  | ReturnType<typeof WaitNext.make>

interface Plan {
  readonly model: ShadowPuppetsModel
  readonly commands: ReadonlyArray<ShadowCommand>
}

const challengeOf = (level: number, seed: number, puppet: number): Challenge =>
  dealChallenge(
    levelAt(config.levels, level),
    arenaOf("wide"),
    outlineOf(puppet, "wide"),
    config.challenges,
    seededRandom(seed)
  )

const challengeNow = (model: ShadowPuppetsModel): Challenge | null =>
  model.phase === "playing" && model.level !== null ? challengeOf(model.level, model.seed, model.puppet) : null

interface Env {
  readonly text: Text
  readonly sound: boolean
  readonly speak: boolean
  readonly saved: ReadonlyArray<ProgressMark>
}

const sayIt = (env: Env, words: string): ReadonlyArray<ShadowCommand> =>
  env.speak && words !== "" ? [SpeakWords.make({ words, language: env.text.language })] : []

const startChallenge = (model: ShadowPuppetsModel, session: StartedLevelSession, env: Env): Plan => {
  const seed = nextSeed(model.seed)
  const count = model.count + 1
  const puppet = (model.puppet + 1) % PuppetIds.length
  const challenge = challengeOf(session.level, seed, puppet)
  const said = askOf(env.text, challenge)
  return {
    model: {
      ...model,
      ...session,
      phase: "playing",
      seed,
      count,
      puppet,
      lamps: challenge.lamps,
      pose: challenge.pose,
      grab: null,
      answer: null,
      frame: 0,
      solved: false,
      mistakes: 0,
      hinted: false,
      slow: false,
      said
    },
    commands: [
      markLevel(Game, session.level),
      WaitSlow.make({ count }),
      ...cueIf(env.sound, "pop"),
      ...sayIt(env, said)
    ]
  }
}

const solveChallenge = (model: ShadowPuppetsModel, challenge: Challenge, env: Env): Plan => {
  const mistakes = model.mistakes + (model.hinted ? 1 : 0) + (model.slow && challenge.kind !== "color" ? 1 : 0)
  const played = finishRound(model, env.saved, judgeRound(mistakes, ladder), ladder)
  const said = explainOf(env.text, challenge)
  return {
    model: {
      ...model,
      ...played.session,
      solved: true,
      grab: null,
      played: model.played + 1,
      change: played.move === "stay" ? "same" : played.move,
      said
    },
    commands: [
      ...cueIf(env.sound, "pop"),
      ...sayIt(env, said),
      markLevel(Game, played.session.level),
      Celebrate.make({}),
      WaitNext.make({ count: model.count })
    ]
  }
}

const press = (model: ShadowPuppetsModel, x: number, y: number, layout: Layout): ShadowPuppetsModel => {
  const hold = grabAt(
    arenaOf(layout),
    model,
    outlineOf(model.puppet, layout),
    canMove(model, challengeNow(model)),
    { x, y },
    config
  )
  if (hold === null) {
    return model
  }
  const held = { ...model, grab: hold.grab }
  return hold.jump ? dragTo(held, x, y, layout) : held
}

const dragTo = (model: ShadowPuppetsModel, x: number, y: number, layout: Layout): ShadowPuppetsModel => {
  if (model.grab === null) {
    return model
  }
  const challenge = challengeNow(model)
  const lockHeight = challenge !== null && challenge.kind === "match" && challenge.move === "lampSide"
  return {
    ...model,
    ...dragScene(arenaOf(layout), { lamps: model.lamps, pose: model.pose }, model.grab, { x, y }, lockHeight)
  }
}

const afterMove = (model: ShadowPuppetsModel, layout: Layout, env: Env): Plan => {
  const challenge = challengeNow(model)
  if (
    challenge !== null &&
    !model.solved &&
    reached(arenaOf(layout), model, outlineOf(model.puppet, layout), challenge, config)
  ) {
    return solveChallenge(model, challenge, env)
  }
  return { model, commands: [] }
}

const envOf = (
  props: { readonly preferences: Preferences },
  queries: {
    readonly progress: AsyncResult.AsyncResult<ReadonlyArray<ProgressMark>, unknown>
    readonly voice: AsyncResult.AsyncResult<boolean, unknown>
  }
): Env => ({
  text: textFor(props.preferences.language),
  sound: props.preferences.sound,
  speak: props.preferences.sound && props.preferences.voice && AsyncResult.getOrElse(queries.voice, () => false),
  saved: savedMarks(queries.progress)
})

export const ShadowPuppetsPageNoDeps = Html.component({
  name: "ShadowPuppetsPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: ShadowPuppetsModel,
  message: ShadowPuppetsMessage,
  events: ShadowPuppetsEvents,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) },
    voice: { query: HasVoice, args: ({ props }) => ({ language: props.preferences.language }) }
  },
  restore: (model) => ({
    ...model,
    phase: model.phase === "show" ? ("show" as const) : ("ready" as const),
    grab: null,
    solved: false,
    answer: null
  })
}).make({
  init: ($) =>
    $.set({
      phase: "ready",
      ...newLevelSession,
      seed: 0,
      count: 0,
      played: 0,
      lamps: showLamps([White], config.show),
      pose: config.show.pose,
      puppet: 0,
      grab: null,
      answer: null,
      frame: 0,
      solved: false,
      mistakes: 0,
      hinted: false,
      slow: false,
      change: "same",
      said: ""
    }).run(rollSeed(ShadowPuppetsMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ seed }),
    ClickedBack: ($) => $.emit(ShadowPuppetsEvents.RequestedBack()),
    ClickedPlay: ($) => {
      const env = envOf($.props, $.queries)
      const session = startSession($.model, env.saved, ladder)
      const plan = startChallenge({ ...$.model, played: 0, change: "same", puppet: -1 }, session, env)
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedShow: ($) => {
      const env = envOf($.props, $.queries)
      return $.set({
        ...$.model,
        phase: "show",
        lamps: showLamps([White], config.show),
        pose: config.show.pose,
        grab: null,
        solved: false,
        answer: null,
        said: env.text.strings.games[Game].showAsk
      }).run(...cueIf(env.sound, "pop"), ...sayIt(env, env.text.strings.games[Game].showAsk))
    },
    PickedAge: ($, { band }) => {
      const env = envOf($.props, $.queries)
      const session = pickAge(band, env.saved, ladder)
      if ($.model.phase !== "playing") {
        return $.set({ ...$.model, ...session }).run(...cueIf(env.sound, "blip"))
      }
      const plan = startChallenge({ ...$.model, played: 0 }, session, env)
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedAnswer: ($, { answer }) => {
      const model = $.model
      const challenge = challengeNow(model)
      if (challenge === null || model.answer !== null || model.solved) {
        return model
      }
      const env = envOf($.props, $.queries)
      const right = answer === challenge.answer
      const next = { ...model, answer, mistakes: model.mistakes + (right ? 0 : 1) }
      if (challenge.kind === "color") {
        const plan = solveChallenge(next, challenge, env)
        return $.set(plan.model).run(...cueIf(env.sound, right ? "pop" : "blip"), ...plan.commands)
      }
      return $.set({ ...next, frame: 0 }).run(...cueIf(env.sound, "blip"), Tick.make({ count: model.count, frame: 1 }))
    },
    Ticked: ($, { count, frame }) => {
      const model = $.model
      const challenge = challengeNow(model)
      if (challenge === null || count !== model.count || model.answer === null || model.solved) {
        return model
      }
      if (frame < config.frames) {
        return $.set({ ...model, frame }).run(Tick.make({ count, frame: frame + 1 }))
      }
      const scene = sceneOf({ ...model, frame: config.frames }, challenge)
      const plan = solveChallenge({ ...model, frame: config.frames }, challenge, envOf($.props, $.queries))
      return $.set({ ...plan.model, lamps: scene.lamps, pose: scene.pose }).run(...plan.commands)
    },
    ClickedHint: ($) => {
      const model = $.model
      const challenge = challengeNow(model)
      if (challenge === null || model.solved || model.hinted || canMove(model, challenge).lamp === false) {
        return model
      }
      const env = envOf($.props, $.queries)
      const said = hintOf(env.text, challenge)
      return $.set({ ...model, hinted: true, said }).run(...cueIf(env.sound, "blip"), ...sayIt(env, said))
    },
    ClickedSkip: ($) => {
      const model = $.model
      if (model.phase !== "playing" || model.solved) {
        return model
      }
      const env = envOf($.props, $.queries)
      const skipped = finishRound(model, env.saved, "struggled", ladder)
      const plan = startChallenge({ ...model, change: "same" }, skipped.session, env)
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedSpeak: ($) => {
      const env = envOf($.props, $.queries)
      const voice = AsyncResult.getOrElse($.queries.voice, () => false)
      return $.model.said === "" || !voice || !env.sound
        ? $.model
        : $.set($.model).run(
            SpeakWords.make({
              delay: Duration.millis(config.speakDelayMs),
              words: $.model.said,
              language: env.text.language
            })
          )
    },
    ClickedPuppet: ($) =>
      $.set({ ...$.model, puppet: ($.model.puppet + 1) % PuppetIds.length }).run(
        ...cueIf(envOf($.props, $.queries).sound, "pop")
      ),
    ToggledLamp: ($, { light }) =>
      $.set({ ...$.model, lamps: toggleLight($.model.lamps, light, config.show) }).run(
        ...cueIf(envOf($.props, $.queries).sound, "blip")
      ),
    ClickedNext: ($) => {
      const env = envOf($.props, $.queries)
      const plan = startChallenge(
        { ...$.model, played: 0, change: "same" },
        startSession($.model, env.saved, ladder),
        env
      )
      return $.set(plan.model).run(...plan.commands)
    },
    ToggledSound: requestSound(ShadowPuppetsEvents.RequestedPreferences),
    PressedStage: ($, { x, y, layout }) => {
      const pressed = press($.model, x, y, layout)
      if (pressed === $.model) {
        return $.model
      }
      const plan = afterMove(pressed, layout, envOf($.props, $.queries))
      return $.set(plan.model).run(...plan.commands)
    },
    DraggedStage: ($, { x, y, layout }) => {
      if ($.model.grab === null || $.model.solved) {
        return $.model
      }
      const plan = afterMove(dragTo($.model, x, y, layout), layout, envOf($.props, $.queries))
      return $.set(plan.model).run(...plan.commands)
    },
    ReleasedStage: ($) => ($.model.grab === null ? $.model : $.set({ ...$.model, grab: null })),
    CompletedWait: ($, { count, step }) => {
      const model = $.model
      if (count !== model.count || model.phase !== "playing") {
        return model
      }
      if (step === "slow") {
        return model.solved ? model : $.set({ ...model, slow: true })
      }
      if (!model.solved) {
        return model
      }
      const env = envOf($.props, $.queries)
      if (model.played >= config.challengesPerSession) {
        const said = plural(env.text, env.text.strings.games[Game].won, model.played)
        return $.set({ ...model, phase: "done", said }).run(
          ...cueIf(env.sound, "fanfare"),
          Celebrate.make({}),
          ...sayIt(env, said)
        )
      }
      const plan = startChallenge(model, startSession(model, env.saved, ladder), env)
      return $.set(plan.model).run(...plan.commands)
    }
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games[Game]
    const saved = savedMarks(h.queries.progress)
    const band = sessionBand(model, saved, ladder)
    const level = sessionLevel(model, saved, ladder)
    const challenge = challengeNow(model)
    const sound = h.props.preferences.sound
    const voice = h.props.preferences.voice && AsyncResult.getOrElse(h.queries.voice, () => false)
    const playing = model.phase === "playing"
    const show = model.phase === "show"
    const dragTask = challenge !== null && canMove(model, challenge).lamp
    return RailLayout(h).children(
      h.div.class("[grid-area:head] flex items-center gap-3 min-w-0").children(
        h.div.class("flex-1 min-w-0").children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name
          })
        ),
        !show &&
          AgeChip(h, {
            variant: "cycle",
            look: "label",
            band,
            label: strings.ageLabel,
            short: strings.age,
            pick: (picked) => ShadowPuppetsMessage.PickedAge({ band: picked })
          })
      ),
      h.div.class(stageArea, "flex flex-col gap-2.5 compact:gap-2").children(
        ShadowStatus(h, model, level, text),
        (playing || show) &&
          model.said !== "" &&
          PromptBar(h, {
            said: model.said,
            speak:
              voice && sound
                ? { label: text.strings.games[Game].speak, message: ShadowPuppetsMessage.ClickedSpeak() }
                : null
          }),
        h.div
          .class("relative flex-1 min-h-0 w-full grid place-items-center @container-size")
          .attrs({
            "data-kind": challenge?.kind ?? model.phase,
            "data-answer": challenge?.answer ?? "",
            "data-count": String(model.count)
          })
          .children(
            OrientedLayout(
              h,
              PuppetStage(h, model, challenge, text, "wide"),
              PuppetStage(h, model, challenge, text, "tall")
            ),
            show && LampChips(h, model.lamps, text),
            model.phase === "ready" && ShadowReady(h, text),
            model.phase === "done" && ShadowDone(h, model, text)
          )
      ),
      ShadowRail(h, model, { dragTask, sound, text })
    )
  }
})

export const ShadowPuppetsPage = ShadowPuppetsPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
