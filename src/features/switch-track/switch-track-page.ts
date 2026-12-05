import type { Array as Arr } from "effect"
import { Command, Component, UiSchema } from "@effect/ui"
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
import { dealTrain, forgiven, isAccepted, nextPace, signChanges } from "../../engine/switch-track.ts"
import type { TrackLevel, TrackTrain } from "../../engine/switch-track.ts"
import { textFor } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { ToySynth } from "../../services/toy-synth.ts"
import { PlayRail, RailButton, RailDivider, RailLayout, stageArea } from "../../components/game-kit/rail-layout.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { TrackSoundNames, TrackSounds } from "./components/track-sounds.ts"
import type { TrackSoundName } from "./components/track-sounds.ts"
import { TrackBoard } from "./components/track-board.ts"
import { DoneCard, ReadyCard, StatusBar } from "./components/track-cards.ts"
import { SwitchTrackMessage, SwitchTrackModel, WaitStep } from "./switch-track-message.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed, seededRandom } from "../../engine/random.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { SoundRailButton, requestSound } from "../../components/game-kit/sound-toggle.ts"

const Game = "switch-track" as const
const config = AppConfig.switchTrack
const ladder = config.ladder
const Levels: Arr.NonEmptyReadonlyArray<TrackLevel> = config.levels

export const SwitchTrackEvents = UiSchema.TaggedEnum({
  RequestedBack: {},
  RequestedPreferences: { preferences: Preferences }
})

class PlayTrackSound extends Command.Service<PlayTrackSound>()("switchTrack/PlayTrackSound", {
  args: { sound: Schema.Literals(TrackSoundNames) }
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const synth = yield* ToySynth
      return ({ sound }) => synth.play(TrackSounds[sound])
    })
  )
}

const WaitOnTrack = Command.make(
  "WaitOnTrack",
  { args: { ms: Schema.Number, step: WaitStep, train: Schema.Number, car: Schema.Number } },
  ({ ms, step, train, car }) =>
    Effect.sleep(Duration.millis(ms)).pipe(Effect.as(SwitchTrackMessage.CompletedTrackWait({ step, train, car })))
)

type TrackCommand =
  | ReturnType<typeof WaitOnTrack.make>
  | ReturnType<typeof PlayTrackSound.make>
  | PlayCueCommand
  | MarkGameProgressCommand
  | ReturnType<typeof Celebrate.make>

interface Plan {
  readonly model: SwitchTrackModel
  readonly commands: ReadonlyArray<TrackCommand>
}

const levelOf = (level: number): TrackLevel => levelAt(Levels, level)

const trainOf = (model: Pick<SwitchTrackModel, "roundLevel" | "seed">): TrackTrain =>
  dealTrain(levelOf(model.roundLevel), seededRandom(model.seed), config.deal)

const rollMs = (model: SwitchTrackModel): number => Math.round(levelOf(model.roundLevel).rollMs * model.pace)

const sounds = (on: boolean, ...names: ReadonlyArray<TrackSoundName>): ReadonlyArray<TrackCommand> =>
  on ? names.map((sound) => PlayTrackSound.make({ sound })) : []

const wait = (ms: number, step: WaitStep, model: Pick<SwitchTrackModel, "train" | "car">): TrackCommand =>
  WaitOnTrack.make({ ms, step, train: model.train, car: model.car })

const spawnMs = Duration.toMillis(Duration.millis(config.spawnDelayMs))

const freshTrain = {
  car: 0,
  chosen: null,
  mistakes: 0,
  carMistakes: 0,
  quick: 0,
  quickOpen: false,
  slow: false,
  hinted: false,
  puff: null
} as const

const beginCar = (model: SwitchTrackModel, index: number, on: boolean): Plan => {
  const train = trainOf(model)
  const base: SwitchTrackModel = {
    ...model,
    car: index,
    chosen: null,
    carMistakes: 0,
    quickOpen: false,
    slow: false,
    hinted: false
  }
  if (index > 0 && signChanges(train.cars, index)) {
    const blocky = levelOf(model.roundLevel).schedule === "blocks"
    return {
      model: { ...base, carState: "flipping" },
      commands: [wait(blocky ? config.blockFlipMs : config.flipMs, "flip", base), ...sounds(on, "chime")]
    }
  }
  return { model: { ...base, carState: "spawn" }, commands: [wait(spawnMs, "spawn", base)] }
}

const startTrain = (model: SwitchTrackModel, level: number, on: boolean): Plan => {
  const begun = beginCar(
    {
      ...model,
      ...freshTrain,
      phase: "playing",
      level,
      roundLevel: level,
      seed: nextSeed(model.seed),
      train: model.train + 1,
      change: "same"
    },
    0,
    on
  )
  return {
    model: begun.model,
    commands: [...begun.commands, markLevel(Game, level), ...sounds(on, "whistle")]
  }
}

const finishTrain = (model: SwitchTrackModel, saved: ReadonlyArray<ProgressMark>, cars: number, on: boolean): Plan => {
  const played = finishRound(model, saved, judgeRound(forgiven(model.mistakes, config.slack), ladder), ladder)
  return {
    model: {
      ...model,
      ...played.session,
      phase: "done",
      change: played.move === "stay" ? "same" : played.move,
      pace: nextPace(model.pace, model.quick, cars, config.pace)
    },
    commands: [markLevel(Game, played.session.level), Celebrate.make({}), ...cueIf(on, "fanfare")]
  }
}

const afterWait = (
  model: SwitchTrackModel,
  saved: ReadonlyArray<ProgressMark>,
  step: WaitStep,
  on: boolean
): Plan | null => {
  switch (step) {
    case "flip":
      return model.carState === "flipping"
        ? { model: { ...model, carState: "spawn" }, commands: [wait(spawnMs, "spawn", model)] }
        : null
    case "spawn":
      return model.carState === "spawn"
        ? {
            model: { ...model, carState: "arriving" },
            commands: [wait(rollMs(model), "arrive", model), ...sounds(on, "chug")]
          }
        : null
    case "arrive":
      return model.carState === "arriving"
        ? {
            model: { ...model, carState: "waiting", quickOpen: true },
            commands: [wait(config.quickMs, "quick", model), wait(config.hintAfterMs, "slow", model)]
          }
        : null
    case "quick":
      return { model: { ...model, quickOpen: false }, commands: [] }
    case "slow":
      return model.carState === "waiting" ? { model: { ...model, slow: true }, commands: [] } : null
    case "bump":
      return model.carState === "bumping"
        ? { model: { ...model, carState: "waiting", chosen: null }, commands: [] }
        : null
    case "ride": {
      if (model.carState !== "riding") {
        return null
      }
      const cars = trainOf(model).cars.length
      const puffed: SwitchTrackModel = { ...model, puff: model.chosen }
      return model.car + 1 < cars ? beginCar(puffed, model.car + 1, on) : finishTrain(puffed, saved, cars, on)
    }
  }
}

export const SwitchTrackPageNoDeps = Html.component({
  name: "SwitchTrackPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: SwitchTrackModel,
  message: SwitchTrackMessage,
  events: SwitchTrackEvents,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) }
  },
  restore: (model) => ({ ...model, phase: "ready" as const, carState: "spawn" as const, chosen: null, puff: null })
}).make({
  init: ($) =>
    $.set({
      phase: "ready",
      ...newLevelSession,
      roundLevel: 1,
      pace: 1,
      seed: 0,
      train: 0,
      carState: "spawn",
      change: "same",
      ...freshTrain
    }).run(rollSeed(SwitchTrackMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ seed }),
    ClickedBack: ($) => $.emit(SwitchTrackEvents.RequestedBack()),
    ClickedPlay: ($) => {
      const session = startSession($.model, savedMarks($.queries.progress), ladder)
      const plan = startTrain({ ...$.model, ...session }, session.level, $.props.preferences.sound)
      return $.set(plan.model).run(...plan.commands)
    },
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      const on = $.props.preferences.sound
      if ($.model.phase !== "playing") {
        return $.set({ ...$.model, ...session, roundLevel: session.level, phase: "ready", change: "same" }).run(
          ...sounds(on, "clack")
        )
      }
      const plan = startTrain({ ...$.model, ...session, pace: 1 }, session.level, on)
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedTunnel: ($, { tunnel }) => {
      const model = $.model
      if (model.phase !== "playing" || (model.carState !== "arriving" && model.carState !== "waiting")) {
        return model
      }
      const train = trainOf(model)
      const car = train.cars[model.car]
      if (car === undefined) {
        return model
      }
      const on = $.props.preferences.sound
      if (isAccepted(train.tunnels, car, tunnel)) {
        return $.set({
          ...model,
          carState: "riding",
          chosen: tunnel,
          quick: model.quick + (model.quickOpen || model.carState === "arriving" ? 1 : 0),
          quickOpen: false
        }).run(wait(config.rideMs, "ride", model), ...sounds(on, "clack", "whistle"))
      }
      return $.set({
        ...model,
        carState: "bumping",
        chosen: tunnel,
        mistakes: model.mistakes + 1,
        carMistakes: model.carMistakes + 1,
        quickOpen: false
      }).run(wait(config.bumpMs, "bump", model), ...sounds(on, "clack", "boing"))
    },
    ClickedHint: ($) => {
      const model = $.model
      if (model.phase !== "playing" || model.hinted) {
        return model
      }
      return $.set({
        ...model,
        hinted: true,
        mistakes: model.carMistakes === 0 ? model.mistakes + 1 : model.mistakes
      }).run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedNewTrain: ($) => {
      const level =
        $.model.phase === "done" ? sessionLevel($.model, savedMarks($.queries.progress), ladder) : $.model.roundLevel
      const plan = startTrain($.model, level, $.props.preferences.sound)
      return $.set(plan.model).run(...plan.commands)
    },
    ClickedNext: ($) => {
      const plan = startTrain(
        $.model,
        sessionLevel($.model, savedMarks($.queries.progress), ladder),
        $.props.preferences.sound
      )
      return $.set(plan.model).run(...plan.commands)
    },
    ToggledSound: requestSound(SwitchTrackEvents.RequestedPreferences),
    CompletedTrackWait: ($, { step, train, car }) => {
      const model = $.model
      if (model.phase !== "playing" || train !== model.train || car !== model.car) {
        return model
      }
      const plan = afterWait(model, savedMarks($.queries.progress), step, $.props.preferences.sound)
      return plan === null ? model : $.set(plan.model).run(...plan.commands)
    }
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games[Game]
    const saved = savedMarks(h.queries.progress)
    const band = sessionBand(model, saved, ladder)
    const shownLevel =
      model.phase === "ready" && model.train === 0 ? sessionLevel(model, saved, ladder) : model.roundLevel
    const shown = { ...model, roundLevel: shownLevel }
    const pipLevel = model.phase === "done" ? sessionLevel(model, saved, ladder) : shownLevel
    const train = trainOf(shown)
    const sound = h.props.preferences.sound
    const playing = model.phase === "playing"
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
          pick: (picked) => SwitchTrackMessage.PickedAge({ band: picked })
        })
      ),
      h.div
        .class(stageArea, "flex flex-col gap-3 compact:gap-2")
        .children(
          StatusBar(h, shown, pipLevel, train, text),
          h.div
            .class("relative flex-1 min-h-0 flex flex-col")
            .children(
              TrackBoard(h, shown, train, rollMs(shown), text),
              model.phase === "ready" && ReadyCard(h, text),
              model.phase === "done" && DoneCard(h, model, text)
            )
        ),
      PlayRail(h).children(
        RailButton(h, {
          icon: "bulb",
          label: strings.hint,
          message: SwitchTrackMessage.ClickedHint(),
          disabled: !playing || model.hinted,
          glow: playing && model.slow && !model.hinted && model.roundLevel > config.toddlerHintLevels
        }),
        RailButton(h, {
          icon: "shuffle",
          label: strings.newTrain,
          message: SwitchTrackMessage.ClickedNewTrain(),
          disabled: model.phase === "ready"
        }),
        RailDivider(h),
        SoundRailButton(h, { sound, text, toggled: SwitchTrackMessage.ToggledSound })
      )
    )
  }
})

export const SwitchTrackPage = SwitchTrackPageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(PlayCue.layer, GameProgressLayer, PlayTrackSound.layer.pipe(Layer.provide(ToySynth.layer)))
  )
)
