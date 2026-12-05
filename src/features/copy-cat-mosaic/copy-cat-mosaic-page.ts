import type { Array as Arr } from "effect"
import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { GameProgressLayer, markLevel } from "../../commands/mark-game-progress.ts"
import type { MarkGameProgressCommand } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import type { PlayCueCommand } from "../../commands/play-cue.ts"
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
import {
  blankGrid,
  designBoard,
  lookMs,
  makeDesign,
  nextHintCell,
  paintCell,
  targetOf
} from "../../engine/copy-cat-mosaic.ts"
import type { CopyLevel } from "../../engine/copy-cat-mosaic.ts"
import { textFor } from "../../i18n/text.ts"
import { HasVoice } from "../../queries/has-voice.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import { PlayRail, RailButton, RailDivider, RailLayout, stageArea } from "../../components/game-kit/rail-layout.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed, seededRandom } from "../../engine/random.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { SoundRailButton, requestSound } from "../../components/game-kit/sound-toggle.ts"
import { CopyBoards } from "./components/copy-boards.ts"
import { CopyDoneCard, CopyReadyCard } from "./components/copy-cards.ts"
import { CopyPromptBar, promptOf } from "./components/copy-prompt.ts"
import { CopyCatMosaicEvents, CopyCatMosaicMessage, CopyCatMosaicModel } from "./copy-cat-mosaic-message.ts"

const Game = "copy-cat-mosaic" as const
const config = AppConfig.copyCatMosaic
const ladder = config.ladder
const Levels: Arr.NonEmptyReadonlyArray<CopyLevel> = config.levels

const WaitForLook = Command.make(
  "WaitForLook",
  { args: { ms: Schema.Number, round: Schema.Number } },
  ({ ms, round }) => Effect.sleep(Duration.millis(ms)).pipe(Effect.as(CopyCatMosaicMessage.CompletedLook({ round })))
)

const WaitForPeek = Command.make(
  "WaitForPeek",
  { args: { round: Schema.Number, peek: Schema.Number } },
  ({ round, peek }) =>
    Effect.sleep(Duration.millis(config.peekMs)).pipe(Effect.as(CopyCatMosaicMessage.CompletedPeek({ round, peek })))
)

type CopyCommand =
  PlayCueCommand | MarkGameProgressCommand | ReturnType<typeof Celebrate.make> | ReturnType<typeof WaitForLook.make>

interface CopyPlan {
  readonly model: CopyCatMosaicModel
  readonly commands: ReadonlyArray<CopyCommand>
}

const levelOf = (level: number): CopyLevel => levelAt(Levels, level)

const freshRound = {
  mistakes: 0,
  peeks: 0,
  peeking: false,
  hintCell: null,
  wobble: [],
  popCell: null
} as const

const startRound = (model: CopyCatMosaicModel, saved: ReadonlyArray<ProgressMark>): CopyPlan => {
  const session = startSession(model, saved, ladder)
  const spec = levelOf(session.level)
  const seed = nextSeed(model.seed)
  const design = makeDesign(spec, config.clump, seededRandom(seed))
  const round = model.round + 1
  const memory = spec.twist === "memory"
  return {
    model: {
      ...model,
      ...freshRound,
      ...session,
      seed,
      phase: memory ? "look" : "playing",
      together: false,
      move: "stay",
      round,
      size: spec.size,
      colors: spec.colors,
      twist: spec.twist,
      design,
      painted: blankGrid(spec.size),
      color: 0
    },
    commands: memory
      ? [WaitForLook.make({ ms: lookMs(spec.size, config.lookBaseMs, config.lookPerCellMs), round })]
      : []
  }
}

const startDesign = (model: CopyCatMosaicModel, saved: ReadonlyArray<ProgressMark>): CopyCatMosaicModel => {
  const { size, colors } = designBoard(
    levelOf(sessionLevel(model, saved, ladder)),
    config.designSizes,
    config.designColors
  )
  return {
    ...model,
    ...freshRound,
    phase: "design",
    together: true,
    round: model.round + 1,
    size,
    colors,
    twist: "copy",
    design: Array.from({ length: size * size }, () => 0),
    painted: blankGrid(size),
    color: 1
  }
}

const targetOfModel = (model: CopyCatMosaicModel): ReadonlyArray<number> =>
  targetOf(model.design, model.size, model.twist)

const instant = (model: CopyCatMosaicModel, saved: ReadonlyArray<ProgressMark>): boolean =>
  !model.together && levelOf(sessionLevel(model, saved, ladder)).instant

const finish = (model: CopyCatMosaicModel, saved: ReadonlyArray<ProgressMark>, on: boolean): CopyPlan => {
  if (model.together) {
    return {
      model: { ...model, phase: "done", hintCell: null, wobble: [] },
      commands: [Celebrate.make({}), ...cueIf(on, "fanfare")]
    }
  }
  const played = finishRound(model, saved, judgeRound(model.mistakes + model.peeks, ladder), ladder)
  return {
    model: {
      ...model,
      ...played.session,
      phase: "done",
      move: played.move,
      rounds: model.rounds + 1,
      hintCell: null,
      wobble: [],
      peeking: false
    },
    commands: [markLevel(Game, played.session.level), Celebrate.make({}), ...cueIf(on, "fanfare")]
  }
}

export const CopyCatMosaicPageNoDeps = Html.component({
  name: "CopyCatMosaicPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: CopyCatMosaicModel,
  message: CopyCatMosaicMessage,
  events: CopyCatMosaicEvents,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) },
    voice: { query: HasVoice, args: ({ props }) => ({ language: props.preferences.language }) }
  },
  restore: (model) => ({ ...model, phase: "ready" as const, peeking: false, rounds: 0, level: null })
}).make({
  init: ($) =>
    $.set({
      seed: 0,
      phase: "ready",
      together: false,
      ...newLevelSession,
      move: "stay",
      round: 0,
      rounds: 0,
      size: 2,
      colors: 2,
      twist: "copy",
      design: [0, 1, 1, 0],
      painted: blankGrid(2),
      color: 0,
      wobbles: 0,
      pops: 0,
      ...freshRound
    }).run(rollSeed(CopyCatMosaicMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ seed }),
    ClickedBack: ($) => $.emit(CopyCatMosaicEvents.RequestedBack()),
    ClickedPlay: ($) => {
      const ids = savedMarks($.queries.progress)
      const plan = startRound($.model, ids)
      return $.set(plan.model).run(
        ...plan.commands,
        markLevel(Game, sessionLevel($.model, ids, ladder)),
        ...cueIf($.props.preferences.sound, "pop")
      )
    },
    PickedAge: ($, { band }) => {
      const ids = savedMarks($.queries.progress)
      const base = { ...$.model, ...pickAge(band, ids, ladder) }
      const on = $.props.preferences.sound
      if ($.model.phase === "ready" || $.model.together) {
        return $.set(base).run(...cueIf(on, "blip"))
      }
      const plan = startRound(base, ids)
      return $.set(plan.model).run(...plan.commands, ...cueIf(on, "blip"))
    },
    ClickedColor: ($, { color }) => $.evolve({ color }).run(...cueIf($.props.preferences.sound, "blip")),
    ClickedHint: ($) => {
      const model = $.model
      if (model.phase !== "playing") {
        return model
      }
      const target = targetOfModel(model)
      const cell = nextHintCell(target, model.painted)
      if (cell === null) {
        return model
      }
      return $.evolve({
        hintCell: cell,
        color: target[cell] ?? model.color,
        mistakes: (n) => n + 1
      }).run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedPeek: ($) => {
      const model = $.model
      if (model.phase !== "playing" || model.twist !== "memory" || model.peeking) {
        return model
      }
      return $.evolve({ peeking: true, peeks: (n) => n + 1 }).run(
        WaitForPeek.make({ round: model.round, peek: model.peeks + 1 }),
        ...cueIf($.props.preferences.sound, "blip")
      )
    },
    ClickedReady: ($) =>
      $.model.phase === "look"
        ? $.evolve({ phase: "playing" }).run(...cueIf($.props.preferences.sound, "pop"))
        : $.model,
    CompletedLook: ($, { round }) =>
      $.model.phase === "look" && $.model.round === round ? $.evolve({ phase: "playing" }) : $.model,
    CompletedPeek: ($, { round, peek }) =>
      $.model.round === round && $.model.peeks === peek ? $.evolve({ peeking: false }) : $.model,
    ClickedSpeak: ($) => {
      const voice = AsyncResult.getOrElse($.queries.voice, () => false)
      if (!voice || !$.props.preferences.sound) {
        return $.model
      }
      return $.run(
        SpeakWords.make({
          delay: Duration.millis(config.speakDelayMs),
          words: promptOf($.model, textFor($.props.preferences.language)),
          language: $.props.preferences.language
        })
      )
    },
    ClickedNext: ($) => {
      const plan = startRound($.model, savedMarks($.queries.progress))
      return $.set(plan.model).run(...plan.commands, ...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedTogether: ($) =>
      $.set(startDesign($.model, savedMarks($.queries.progress))).run(...cueIf($.props.preferences.sound, "pop")),
    ClickedSolo: ($) => {
      const plan = startRound($.model, savedMarks($.queries.progress))
      return $.set(plan.model).run(...plan.commands, ...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedPass: ($) =>
      $.model.phase === "design"
        ? $.evolve({ phase: "playing", color: 0, popCell: null, painted: blankGrid($.model.size) }).run(
            ...cueIf($.props.preferences.sound, "fanfare")
          )
        : $.model,
    ToggledSound: requestSound(CopyCatMosaicEvents.RequestedPreferences),
    TouchedTile: ($, { grid, cell }) => {
      const model = $.model
      const on = $.props.preferences.sound
      if (model.phase === "design" && grid === "model") {
        return model.design[cell] === model.color
          ? model
          : $.evolve({
              design: (design) => design.map((color, index) => (index === cell ? model.color : color)),
              popCell: cell,
              pops: (n) => n + 1
            }).run(...cueIf(on, "blip"))
      }
      if (model.phase !== "playing" || grid !== "yours" || model.painted[cell] === model.color) {
        return model
      }
      const saved = savedMarks($.queries.progress)
      const target = targetOfModel(model)
      const result = paintCell(
        target,
        model.painted,
        cell,
        model.color,
        instant(model, saved),
        config.fullCheckMistakes
      )
      const base: CopyCatMosaicModel = {
        ...model,
        painted: result.painted,
        popCell: cell,
        pops: model.pops + 1,
        hintCell: model.hintCell === cell ? null : model.hintCell,
        wobble: model.wobble.filter((other) => other !== cell),
        mistakes: model.mistakes + result.mistakes
      }
      if (result.solved) {
        const plan = finish(base, saved, on)
        return $.set(plan.model).run(...plan.commands)
      }
      if (result.wrong.length > 0) {
        return $.set({ ...base, wobble: result.wrong, wobbles: model.wobbles + 1 }).run(...cueIf(on, "blip"))
      }
      return $.set(base).run(...cueIf(on, "pop"))
    }
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games[Game]
    const ids = savedMarks(h.queries.progress)
    const band = sessionBand(model, ids, ladder)
    const sound = h.props.preferences.sound
    const voice = h.props.preferences.voice && AsyncResult.getOrElse(h.queries.voice, () => false) && sound
    const playing = model.phase === "playing"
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
          band,
          label: strings.ageLabel,
          short: strings.age,
          pick: (picked) => CopyCatMosaicMessage.PickedAge({ band: picked })
        })
      ),
      h.div
        .class(stageArea, "flex flex-col gap-3 compact:gap-2")
        .children(
          CopyPromptBar(h, model, text, voice && model.phase !== "ready"),
          h.div
            .class("relative flex-1 min-h-0 flex flex-col")
            .children(
              CopyBoards(h, model, text),
              model.phase === "ready" && CopyReadyCard(h, text),
              model.phase === "done" && CopyDoneCard(h, model, text)
            )
        ),
      PlayRail(h).children(
        RailButton(h, {
          icon: "bulb",
          label: strings.hint,
          message: CopyCatMosaicMessage.ClickedHint(),
          disabled: !playing,
          glow: playing && model.wobble.length > 0
        }),
        model.twist === "memory" &&
          !model.together &&
          RailButton(h, {
            icon: "eye",
            label: strings.peek,
            message: CopyCatMosaicMessage.ClickedPeek(),
            disabled: !playing || model.peeking,
            pressed: model.peeking
          }),
        RailButton(h, {
          icon: "players",
          label: strings.together,
          message: CopyCatMosaicMessage.ClickedTogether(),
          pressed: model.together
        }),
        RailDivider(h),
        SoundRailButton(h, { sound, text, toggled: CopyCatMosaicMessage.ToggledSound })
      )
    )
  }
})

export const CopyCatMosaicPage = CopyCatMosaicPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
