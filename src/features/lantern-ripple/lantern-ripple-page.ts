import type { Array as Arr } from "effect"
import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { GameProgressLayer, markLevel } from "../../commands/mark-game-progress.ts"
import type { MarkGameProgressCommand } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import type { PlayCueCommand } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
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
import { judgeRound, levelAt } from "../../engine/staircase.ts"
import { answer, dealTrial, holdMs, isSequence, trialSeed } from "../../engine/lantern-ripple.ts"
import type { LanternLevel, LanternTrial } from "../../engine/lantern-ripple.ts"
import { textFor } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { ToySynth } from "../../services/toy-synth.ts"
import { PlayRail, RailButton, RailDivider, RailLayout, stageArea } from "../../components/game-kit/rail-layout.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { LanternSoundNames, lanternSound } from "./components/lantern-sounds.ts"
import type { LanternSoundName } from "./components/lantern-sounds.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed, seededRandom } from "../../engine/random.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { SoundRailButton, requestSound } from "../../components/game-kit/sound-toggle.ts"
import { LanternRippleEvents, LanternRippleMessage, LanternRippleModel, WaitStep } from "./lantern-ripple-message.ts"
import { LanternBoard } from "./components/lantern-board.ts"
import { LanternPrompt } from "./components/lantern-prompt.ts"
import { LanternDoneCard, LanternReadyCard, LanternStatus } from "./components/lantern-cards.ts"

const Game = "lantern-ripple" as const
const config = AppConfig.lanternRipple
const ladder = config.ladder
const Levels: Arr.NonEmptyReadonlyArray<LanternLevel> = config.levels

class PlayLanternSound extends Command.Service<PlayLanternSound>()("lanternRipple/PlayLanternSound", {
  args: { sound: Schema.Literals(LanternSoundNames), colors: Schema.Array(Schema.Number) }
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const synth = yield* ToySynth
      return ({ sound, colors }) => synth.play(lanternSound(sound, colors))
    })
  )
}

const WaitForLanterns = Command.make(
  "WaitForLanterns",
  { args: { ms: Schema.Number, step: WaitStep, round: Schema.Number, trial: Schema.Number } },
  ({ ms, step, round, trial }) =>
    Effect.sleep(Duration.millis(ms)).pipe(Effect.as(LanternRippleMessage.CompletedLanternWait({ step, round, trial })))
)

type LanternCommand =
  | ReturnType<typeof WaitForLanterns.make>
  | ReturnType<typeof PlayLanternSound.make>
  | PlayCueCommand
  | MarkGameProgressCommand
  | ReturnType<typeof Celebrate.make>

interface Plan {
  readonly model: LanternRippleModel
  readonly commands: ReadonlyArray<LanternCommand>
}

const levelOf = (level: number): LanternLevel => levelAt(Levels, level)

const trialOf = (model: Pick<LanternRippleModel, "roundLevel" | "seed" | "trial">): LanternTrial =>
  dealTrial(
    levelOf(model.roundLevel),
    seededRandom(trialSeed(model.seed, model.trial, config.trialSeedStep)),
    config.colorCount
  )

const sound = (
  on: boolean,
  name: LanternSoundName,
  colors: ReadonlyArray<number> = []
): ReadonlyArray<LanternCommand> => (on ? [PlayLanternSound.make({ sound: name, colors })] : [])

const wait = (ms: number, step: WaitStep, model: Pick<LanternRippleModel, "round" | "trial">): LanternCommand =>
  WaitForLanterns.make({ ms, step, round: model.round, trial: model.trial })

const freshTrial = {
  step: -1,
  glowing: false,
  turned: false,
  lit: [],
  picked: null,
  mistakes: 0,
  stepMisses: 0,
  miss: null
} as const

const startTrial = (model: LanternRippleModel): Plan => {
  const next: LanternRippleModel = { ...model, ...freshTrial, phase: "watch" }
  return { model: next, commands: [wait(config.startDelayMs, "start", next)] }
}

const startRound = (model: LanternRippleModel, level: number, on: boolean): Plan => {
  const plan = startTrial({
    ...model,
    level,
    roundLevel: level,
    seed: nextSeed(model.seed),
    round: model.round + 1,
    trial: 0,
    roundMistakes: 0,
    rose: false
  })
  return {
    model: plan.model,
    commands: [...plan.commands, markLevel(Game, level), ...sound(on, "sparkle")]
  }
}

const afterShow = (model: LanternRippleModel, on: boolean): Plan => {
  const level = levelOf(model.roundLevel)
  const base: LanternRippleModel = { ...model, glowing: false }
  if (level.mode === "backward") {
    return {
      model: { ...base, phase: "move" },
      commands: [wait(config.rewindMs, "move", base), ...sound(on, "rewind")]
    }
  }
  if (level.mode === "shift") {
    return {
      model: { ...base, phase: "move", turned: true },
      commands: [wait(config.turnMs, "move", base), ...sound(on, "turn")]
    }
  }
  return { model: { ...base, phase: "answer" }, commands: [] }
}

const showStep = (model: LanternRippleModel, index: number, on: boolean): Plan => {
  const trial = trialOf(model)
  const lantern = trial.lanterns[index]
  const next: LanternRippleModel = { ...model, step: index, glowing: true }
  return {
    model: next,
    commands: [wait(config.stepMs, "show", next), ...sound(on, "bell", lantern === undefined ? [] : [lantern.color])]
  }
}

const finishTrial = (model: LanternRippleModel, saved: ReadonlyArray<ProgressMark>, on: boolean): Plan => {
  const played = finishRound(model, saved, judgeRound(model.mistakes, ladder), ladder)
  return {
    model: {
      ...model,
      ...played.session,
      phase: "lit",
      rose: model.rose || played.move === "up",
      roundMistakes: model.roundMistakes + model.mistakes
    },
    commands: [wait(config.litPauseMs, "lit", model), markLevel(Game, played.session.level), ...sound(on, "sparkle")]
  }
}

const afterWait = (
  model: LanternRippleModel,
  step: WaitStep,
  saved: ReadonlyArray<ProgressMark>,
  on: boolean
): Plan | null => {
  const level = levelOf(model.roundLevel)
  const trial = trialOf(model)
  switch (step) {
    case "start":
      if (model.phase !== "watch") {
        return null
      }
      return isSequence(level.mode)
        ? showStep(model, 0, on)
        : {
            model: { ...model, step: 0, glowing: true },
            commands: [
              wait(holdMs(level, config), "hold", model),
              ...sound(
                on,
                "chord",
                trial.lanterns.map((lantern) => lantern.color)
              )
            ]
          }
    case "show":
      return model.phase === "watch"
        ? { model: { ...model, glowing: false }, commands: [wait(config.gapMs, "gap", model)] }
        : null
    case "gap":
      if (model.phase !== "watch") {
        return null
      }
      return model.step + 1 < trial.lanterns.length ? showStep(model, model.step + 1, on) : afterShow(model, on)
    case "hold":
      return model.phase === "watch" ? afterShow(model, on) : null
    case "move":
      return model.phase === "move" ? { model: { ...model, phase: "answer" }, commands: [] } : null
    case "lit": {
      if (model.phase !== "lit") {
        return null
      }
      if (model.trial + 1 < config.trials) {
        return startTrial({ ...model, roundLevel: sessionLevel(model, saved, ladder), trial: model.trial + 1 })
      }
      return {
        model: { ...model, phase: "done" },
        commands: [Celebrate.make({}), ...cueIf(on, "fanfare")]
      }
    }
  }
}

export const LanternRipplePageNoDeps = Html.component({
  name: "LanternRipplePage",
  props: Schema.Struct({ preferences: Preferences }),
  model: LanternRippleModel,
  message: LanternRippleMessage,
  events: LanternRippleEvents,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) }
  },
  restore: (model) => ({ ...model, ...freshTrial, phase: "ready" as const })
}).make({
  init: ($) =>
    $.set({
      phase: "ready",
      ...newLevelSession,
      roundLevel: 1,
      seed: 0,
      round: 0,
      trial: 0,
      roundMistakes: 0,
      rose: false,
      misses: 0,
      nudges: 0,
      ...freshTrial
    }).run(rollSeed(LanternRippleMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ seed }),
    ClickedBack: ($) => $.emit(LanternRippleEvents.RequestedBack()),
    ClickedPlay: ($) => {
      const session = startSession($.model, savedMarks($.queries.progress), ladder)
      const plan = startRound({ ...$.model, ...session }, session.level, $.props.preferences.sound)
      return $.set(plan.model).run(...plan.commands)
    },
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      if ($.model.phase === "ready" || $.model.phase === "done") {
        return $.set({ ...$.model, ...session, roundLevel: session.level, phase: "ready" }).run(
          ...sound($.props.preferences.sound, "pick")
        )
      }
      const plan = startRound({ ...$.model, ...session }, session.level, $.props.preferences.sound)
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedLantern: ($, { spot }) => {
      const model = $.model
      if (model.phase !== "answer") {
        return model
      }
      const level = levelOf(model.roundLevel)
      const trial = trialOf(model)
      const on = $.props.preferences.sound
      if (!isSequence(level.mode) && model.picked === null) {
        return $.set({ ...model, nudges: model.nudges + 1 }).run(...sound(on, "miss"))
      }
      const result = answer(trial, level.mode, model.lit, spot, model.picked)
      switch (result._tag) {
        case "Ignored":
          return model
        case "Missed":
          return $.set({
            ...model,
            mistakes: model.mistakes + 1,
            stepMisses: model.stepMisses + 1,
            miss: spot,
            misses: model.misses + 1
          }).run(...sound(on, "miss"))
        case "Lit": {
          const lit = { ...model, lit: [...model.lit, spot], stepMisses: 0, miss: null }
          if (!result.finished) {
            return $.set(lit).run(...sound(on, "bell", [result.color]))
          }
          const plan = finishTrial(lit, savedMarks($.queries.progress), on)
          return $.set(plan.model).run(...sound(on, "bell", [result.color]), ...plan.commands)
        }
      }
    },
    ClickedColor: ($, { color }) =>
      $.model.phase === "answer"
        ? $.set({ ...$.model, picked: color }).run(...sound($.props.preferences.sound, "bell", [color]))
        : $.model,
    ClickedShowAgain: ($) => {
      const model = $.model
      if (model.phase !== "answer") {
        return model
      }
      const plan = startTrial(model)
      return $.set({ ...plan.model, mistakes: model.mistakes + 1 }).run(...plan.commands)
    },
    ClickedNewLanterns: ($) => {
      const level =
        $.model.phase === "done" ? sessionLevel($.model, savedMarks($.queries.progress), ladder) : $.model.roundLevel
      const plan = startRound($.model, level, $.props.preferences.sound)
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedNext: ($) => {
      const plan = startRound(
        $.model,
        sessionLevel($.model, savedMarks($.queries.progress), ladder),
        $.props.preferences.sound
      )
      return $.set(plan.model).run(...plan.commands)
    },
    ToggledSound: requestSound(LanternRippleEvents.RequestedPreferences),
    CompletedLanternWait: ($, { step, round, trial }) => {
      const model = $.model
      if (round !== model.round || trial !== model.trial) {
        return model
      }
      const plan = afterWait(model, step, savedMarks($.queries.progress), $.props.preferences.sound)
      return plan === null ? model : $.set(plan.model).run(...plan.commands)
    }
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games[Game]
    const saved = savedMarks(h.queries.progress)
    const band = sessionBand(model, saved, ladder)
    const shownLevel =
      model.phase === "ready" && model.round === 0 ? sessionLevel(model, saved, ladder) : model.roundLevel
    const shown: LanternRippleModel = { ...model, roundLevel: shownLevel }
    const level = levelOf(shownLevel)
    const trial = trialOf(shown)
    const on = h.props.preferences.sound
    const playing = model.phase !== "ready" && model.phase !== "done"
    return RailLayout(h).children(
      h.div.class("[grid-area:head] flex items-center gap-3 min-w-0").children(
        h.div.class("flex-1 min-w-0").children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: text.strings.games[Game].intro, preferences: h.props.preferences }
          })
        ),
        AgeChip(h, {
          variant: "cycle",
          look: "label",
          band,
          label: strings.ageLabel,
          short: strings.age,
          pick: (picked) => LanternRippleMessage.PickedAge({ band: picked })
        })
      ),
      h.div
        .class(stageArea, "flex flex-col gap-3 compact:gap-2")
        .children(
          LanternStatus(h, shown, text),
          h.div
            .class("relative flex-1 min-h-0 flex flex-col")
            .children(
              LanternBoard(h, shown, level, trial, text),
              model.phase === "ready" && LanternReadyCard(h, text),
              model.phase === "done" && LanternDoneCard(h, model, text)
            ),
          LanternPrompt(h, shown, level, trial, text)
        ),
      PlayRail(h).children(
        RailButton(h, {
          icon: "eye",
          label: strings.showAgain,
          message: LanternRippleMessage.ClickedShowAgain(),
          disabled: model.phase !== "answer",
          glow: model.phase === "answer" && model.stepMisses >= config.hintAfter
        }),
        RailButton(h, {
          icon: "shuffle",
          label: strings.newLanterns,
          message: LanternRippleMessage.ClickedNewLanterns(),
          disabled: !playing && model.phase !== "done"
        }),
        RailDivider(h),
        SoundRailButton(h, { sound: on, text, toggled: LanternRippleMessage.ToggledSound })
      )
    )
  }
})

export const LanternRipplePage = LanternRipplePageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(PlayCue.layer, GameProgressLayer, PlayLanternSound.layer.pipe(Layer.provide(ToySynth.layer)))
  )
)
