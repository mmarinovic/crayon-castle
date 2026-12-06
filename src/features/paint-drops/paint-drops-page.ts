import type { Array as Arr } from "effect"
import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { GameProgressLayer, markLevel } from "../../commands/mark-game-progress.ts"
import type { MarkGameProgressCommand } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import type { PlayCueCommand } from "../../commands/play-cue.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AppConfig } from "../../config.ts"
import { DropColors } from "../../constants/paint-drops.ts"
import { PaintCorners } from "../../constants/palette.ts"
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
import { mixPaint } from "../../engine/mix.ts"
import {
  answerOf,
  dealRound,
  dropGoal,
  dropStart,
  dropsCounted,
  fillCheck,
  frameSize,
  jarDrops
} from "../../engine/paint-drops.ts"
import type { DropRound, DropsLevel } from "../../engine/paint-drops.ts"
import { plural, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { HasVoice } from "../../queries/has-voice.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import { PlayRail, RailButton, RailDivider, RailLayout, stageArea } from "../../components/game-kit/rail-layout.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { nextSeed, randomInt, seededRandom } from "../../engine/random.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { SoundRailButton, requestSound } from "../../components/game-kit/sound-toggle.ts"
import { PaintDropsMessage, PaintDropsModel, WaitKind } from "./paint-drops-message.ts"
import type { Feedback } from "./paint-drops-message.ts"
import { DoneCard, ReadyCard } from "./components/drop-cards.ts"
import { PromptBar } from "./components/drop-prompt.ts"
import { RoundBoard } from "./components/drop-board.ts"
import { feedbackText, promptOf } from "./components/drop-words.ts"

const Game = "paint-drops" as const
const Config = AppConfig.paintDrops
const ladder = Config.ladder
const Levels: Arr.NonEmptyReadonlyArray<DropsLevel> = Config.levels

export const PaintDropsEvents = UiSchema.TaggedEnum({
  RequestedBack: {},
  RequestedPreferences: { preferences: Preferences }
})

const WaitOnDrops = Command.make(
  "WaitOnDrops",
  { args: { ms: Schema.Number, kind: WaitKind, step: Schema.Number } },
  ({ ms, kind, step }) =>
    Effect.sleep(Duration.millis(ms)).pipe(Effect.as(PaintDropsMessage.CompletedDropsWait({ kind, step })))
)

type DropsCommand =
  | ReturnType<typeof WaitOnDrops.make>
  | ReturnType<typeof SpeakWords.make>
  | PlayCueCommand
  | MarkGameProgressCommand
  | ReturnType<typeof Celebrate.make>

interface Plan {
  readonly model: PaintDropsModel
  readonly commands: ReadonlyArray<DropsCommand>
}

const levelOf = (level: number): DropsLevel => levelAt(Levels, level)

const roundOf = (model: PaintDropsModel, saved: ReadonlyArray<ProgressMark>): DropRound =>
  dealRound(levelOf(sessionLevel(model, saved, ladder)), model.roundIndex, seededRandom(model.seed))

const wait = (ms: number, kind: WaitKind, step: number): DropsCommand => WaitOnDrops.make({ ms, kind, step })

const jarColor = (round: DropRound): string => mixPaint(jarDrops(round), PaintCorners) ?? DropColors.blue

const freshRound = {
  dropped: 0,
  mistakes: 0,
  feedback: "none",
  wrongPick: null,
  covered: false,
  solved: false
} as const

const beginRound = (model: PaintDropsModel, saved: ReadonlyArray<ProgressMark>, roundIndex: number): Plan => {
  const step = model.step + 1
  const next: PaintDropsModel = { ...model, ...freshRound, roundIndex, seed: nextSeed(model.seed), step }
  const round = roundOf(next, saved)
  return {
    model: next,
    commands: round.kind === "snapshot" && round.flashMs > 0 ? [wait(round.flashMs, "cover", step)] : []
  }
}

const beginSession = (model: PaintDropsModel, saved: ReadonlyArray<ProgressMark>, sound: boolean): Plan => {
  const session = startSession(model, saved, ladder)
  const begun = beginRound(
    { ...model, ...session, phase: "playing", change: "same", counted: 0, jars: [], feedbackKey: 0 },
    saved,
    0
  )
  return {
    model: begun.model,
    commands: [...begun.commands, markLevel(Game, session.level), ...cueIf(sound, "pop")]
  }
}

const solve = (model: PaintDropsModel, round: DropRound, sound: boolean): Plan => {
  const step = model.step + 1
  return {
    model: {
      ...model,
      solved: true,
      covered: false,
      feedback: "good",
      feedbackKey: model.feedbackKey + 1,
      wrongPick: null,
      counted: model.counted + dropsCounted(round),
      jars: [...model.jars, jarColor(round)],
      step
    },
    commands: [wait(Config.roundDelayMs, "next", step), ...cueIf(sound, "pop")]
  }
}

const miss = (model: PaintDropsModel, feedback: Feedback, wrongPick: number | null, sound: boolean): Plan => ({
  model: {
    ...model,
    mistakes: model.mistakes + 1,
    feedback,
    feedbackKey: model.feedbackKey + 1,
    wrongPick,
    covered: false
  },
  commands: cueIf(sound, "blip")
})

const advance = (model: PaintDropsModel, saved: ReadonlyArray<ProgressMark>, sound: boolean): Plan => {
  const played = finishRound(model, saved, judgeRound(model.mistakes, ladder), ladder)
  const stepped: PaintDropsModel = {
    ...model,
    ...played.session,
    change: played.move === "stay" ? model.change : played.move
  }
  const progress = markLevel(Game, played.session.level)
  if (model.roundIndex + 1 >= Config.roundsPerSession) {
    return {
      model: {
        ...stepped,
        phase: "done",
        away: randomInt(seededRandom(nextSeed(model.seed)), 0, 2),
        step: model.step + 1
      },
      commands: [progress, Celebrate.make({}), ...cueIf(sound, "fanfare")]
    }
  }
  const begun = beginRound(stepped, saved, model.roundIndex + 1)
  return { model: begun.model, commands: [progress, ...begun.commands] }
}

const spokenNow = (model: PaintDropsModel, saved: ReadonlyArray<ProgressMark>, text: Text): string => {
  const strings = text.strings.games[Game]
  if (model.phase === "ready") {
    return strings.intro
  }
  if (model.phase === "done") {
    return `${strings.finished} ${plural(text, strings.praise, model.counted)}`
  }
  const round = roundOf(model, saved)
  const said = feedbackText(text, model, round)
  return said === "" ? promptOf(text, round, model.covered) : said
}

const sayNow = (
  preferences: Preferences,
  voice: boolean,
  model: PaintDropsModel,
  saved: ReadonlyArray<ProgressMark>
): ReadonlyArray<DropsCommand> => {
  const text = textFor(preferences.language)
  const line = spokenNow(model, saved, text)
  return preferences.sound && preferences.voice && voice && line !== ""
    ? [SpeakWords.make({ words: line, language: text.language })]
    : []
}

export const PaintDropsPageNoDeps = Html.component({
  name: "PaintDropsPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: PaintDropsModel,
  message: PaintDropsMessage,
  events: PaintDropsEvents,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) },
    voice: { query: HasVoice, args: ({ props }) => ({ language: props.preferences.language }) }
  },
  restore: (model) => ({ ...model, phase: "ready" as const })
}).make({
  init: ($) =>
    $.set({
      phase: "ready",
      ...newLevelSession,
      change: "same",
      roundIndex: 0,
      seed: 0,
      counted: 0,
      jars: [],
      step: 0,
      away: 0,
      feedbackKey: 0,
      ...freshRound
    }).run(rollSeed(PaintDropsMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ seed }),
    ClickedBack: ($) => $.emit(PaintDropsEvents.RequestedBack()),
    PickedAge: ($, { band }) => {
      const saved = savedMarks($.queries.progress)
      const sound = $.props.preferences.sound
      const reset = { ...$.model, ...pickAge(band, saved, ladder) }
      if ($.model.phase !== "playing") {
        return $.set({ ...reset, phase: "ready" }).run(...cueIf(sound, "pop"))
      }
      const plan = beginSession(reset, saved, sound)
      const voice = AsyncResult.getOrElse($.queries.voice, () => false)
      return $.set(plan.model).run(...plan.commands, ...sayNow($.props.preferences, voice, plan.model, saved))
    },
    ClickedPlay: ($) => {
      const saved = savedMarks($.queries.progress)
      const plan = beginSession($.model, saved, $.props.preferences.sound)
      const voice = AsyncResult.getOrElse($.queries.voice, () => false)
      return $.set(plan.model).run(...plan.commands, ...sayNow($.props.preferences, voice, plan.model, saved))
    },
    ClickedPlayAgain: ($) => {
      const saved = savedMarks($.queries.progress)
      const plan = beginSession($.model, saved, $.props.preferences.sound)
      const voice = AsyncResult.getOrElse($.queries.voice, () => false)
      return $.set(plan.model).run(...plan.commands, ...sayNow($.props.preferences, voice, plan.model, saved))
    },
    ClickedPipette: ($) => {
      const model = $.model
      const round = roundOf(model, savedMarks($.queries.progress))
      if (model.phase !== "playing" || model.solved || (round.kind !== "fill" && round.kind !== "partner")) {
        return model
      }
      if (dropStart(round) + model.dropped >= frameSize(round)) {
        return model
      }
      return $.set({ ...model, dropped: model.dropped + 1, feedback: "none" }).run(
        ...cueIf($.props.preferences.sound, "blip")
      )
    },
    ClickedTakeBack: ($) => {
      const model = $.model
      if (model.phase !== "playing" || model.solved || model.dropped === 0) {
        return model
      }
      return $.set({ ...model, dropped: model.dropped - 1, feedback: "none" }).run(
        ...cueIf($.props.preferences.sound, "blip")
      )
    },
    ClickedCheck: ($) => {
      const model = $.model
      const round = roundOf(model, savedMarks($.queries.progress))
      const sound = $.props.preferences.sound
      if (model.phase !== "playing" || model.solved || (round.kind !== "fill" && round.kind !== "partner")) {
        return model
      }
      const result = fillCheck(dropStart(round) + model.dropped, dropGoal(round))
      const plan = result === "ok" ? solve(model, round, sound) : miss(model, result, null, sound)
      const voice = AsyncResult.getOrElse($.queries.voice, () => false)
      return $.set(plan.model).run(
        ...plan.commands,
        ...sayNow($.props.preferences, voice, plan.model, savedMarks($.queries.progress))
      )
    },
    ClickedChoice: ($, { value }) => {
      const model = $.model
      const round = roundOf(model, savedMarks($.queries.progress))
      const sound = $.props.preferences.sound
      if (model.phase !== "playing" || model.solved || round.kind === "fill" || round.kind === "partner") {
        return model
      }
      const plan = value === answerOf(round) ? solve(model, round, sound) : miss(model, "wrong", value, sound)
      const voice = AsyncResult.getOrElse($.queries.voice, () => false)
      return $.set(plan.model).run(
        ...plan.commands,
        ...sayNow($.props.preferences, voice, plan.model, savedMarks($.queries.progress))
      )
    },
    ClickedPeek: ($) => {
      const model = $.model
      const round = roundOf(model, savedMarks($.queries.progress))
      if (model.phase !== "playing" || model.solved || round.kind !== "snapshot" || !model.covered) {
        return model
      }
      const step = model.step + 1
      return $.set({ ...model, covered: false, step }).run(
        wait(round.flashMs, "cover", step),
        ...cueIf($.props.preferences.sound, "blip")
      )
    },
    ClickedSpeak: ($) => {
      const text = textFor($.props.preferences.language)
      const line = spokenNow($.model, savedMarks($.queries.progress), text)
      const voice = AsyncResult.getOrElse($.queries.voice, () => false)
      return $.props.preferences.sound && voice && line !== ""
        ? $.set($.model).run(
            SpeakWords.make({
              delay: Duration.millis(Config.speakDelayMs),
              words: line,
              language: text.language
            })
          )
        : $.model
    },
    ToggledSound: requestSound(PaintDropsEvents.RequestedPreferences),
    CompletedDropsWait: ($, { kind, step }) => {
      const model = $.model
      if (model.phase !== "playing" || step !== model.step) {
        return model
      }
      const saved = savedMarks($.queries.progress)
      const voice = AsyncResult.getOrElse($.queries.voice, () => false)
      if (kind === "cover") {
        if (model.solved || model.mistakes > 0) {
          return model
        }
        const covered = { ...model, covered: true }
        return $.set(covered).run(...sayNow($.props.preferences, voice, covered, saved))
      }
      const plan = advance(model, saved, $.props.preferences.sound)
      return $.set(plan.model).run(...plan.commands, ...sayNow($.props.preferences, voice, plan.model, saved))
    }
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games[Game]
    const sound = h.props.preferences.sound
    const speaker = sound && h.props.preferences.voice && AsyncResult.getOrElse(h.queries.voice, () => false)
    const saved = savedMarks(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const playing = model.phase === "playing"
    const round = roundOf(model, saved)
    const fillRound = playing && (round.kind === "fill" || round.kind === "partner")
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
          pick: (band) => PaintDropsMessage.PickedAge({ band })
        })
      ),
      h.div
        .class(stageArea, "flex flex-col gap-3 compact:gap-2")
        .attrs({
          "data-kind": playing ? round.kind : model.phase,
          "data-answer": playing ? String(answerOf(round)) : "",
          "data-goal": playing ? String(dropGoal(round) - dropStart(round)) : "",
          "data-solved": String(model.solved)
        })
        .children(
          playing && PromptBar(h, model, round, text, speaker),
          h.div
            .class("relative flex-1 min-h-0")
            .children(
              model.phase === "ready"
                ? ReadyCard(h, text, speaker)
                : model.phase === "done"
                  ? DoneCard(h, model, text, speaker)
                  : RoundBoard(h, model, round, level, text)
            )
        ),
      PlayRail(h).children(
        RailButton(h, {
          icon: "undo",
          label: strings.takeBack,
          message: PaintDropsMessage.ClickedTakeBack(),
          disabled: !fillRound || model.dropped === 0 || model.solved
        }),
        RailButton(h, {
          icon: "eye",
          label: strings.peek,
          message: PaintDropsMessage.ClickedPeek(),
          disabled: !(playing && round.kind === "snapshot" && model.covered && !model.solved),
          glow: playing && round.kind === "snapshot" && model.covered && model.mistakes > 0
        }),
        RailDivider(h),
        SoundRailButton(h, { sound, text, toggled: PaintDropsMessage.ToggledSound })
      )
    )
  }
})

export const PaintDropsPage = PaintDropsPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
