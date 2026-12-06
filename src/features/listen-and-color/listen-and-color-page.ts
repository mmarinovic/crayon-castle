import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Celebrate } from "../../commands/celebrate.ts"
import { GameProgressLayer, markLevel, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import { Bubble, PanelButton } from "../../components/game-kit/brain-kit.ts"
import { CrayonRow } from "../../components/game-kit/crayon-row.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { AppConfig } from "../../config.ts"
import { BasicInks } from "../../constants/basic-colors.ts"
import { Preferences } from "../../domain/preferences.ts"
import { isListenDone, judgeTap, makeListenRound, paintedColor } from "../../engine/listen-and-color.ts"
import type { ListenRound } from "../../engine/listen-and-color.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { nextSeed } from "../../engine/random.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"
import { ScenePartIds } from "../../constants/listen-and-color.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import { SpeakButton } from "../../components/speak-button.ts"
import { SceneArt } from "./components/scene-art.ts"

const Game = "listen-and-color" as const
const config = AppConfig.listenAndColor
const ladder = config.ladder

const ListenAndColorMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedCrayon: { color: Schema.String },
  TappedPart: { part: Schema.Literals(ScenePartIds) },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
type ListenAndColorMessage = typeof ListenAndColorMessage.Type

export const ListenAndColorEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const ListenAndColorModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  picked: Schema.NullOr(Schema.String),
  step: Schema.Number,
  needCrayon: Schema.Boolean,
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.String),
  solved: Schema.Boolean,
  dealt: Schema.NullOr(Schema.Number),
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
type ListenAndColorModel = typeof ListenAndColorModel.Type

const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(ListenAndColorMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = {
  step: 0,
  needCrayon: false,
  mistakes: 0,
  oops: 0,
  missed: null,
  solved: false,
  dealt: null
} as const

const strings = (text: Text) => text.strings.games[Game]

const instruction = (text: Text, round: ListenRound, step: number): string => {
  const target = round.steps[step]
  const s = strings(text)
  return target === undefined
    ? s.solved
    : fill(s.ask, { part: s.parts[target.part], color: s.colorWords[target.color] })
}

export const ListenAndColorPageNoDeps = Html.component({
  name: "ListenAndColorPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: ListenAndColorModel,
  message: ListenAndColorMessage,
  events: ListenAndColorEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) =>
    model.solved && !model.finished
      ? { ...model, ...freshRound, seed: nextSeed(model.seed), picked: null, bumped: false }
      : { ...model, missed: null, bumped: false }
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      seed: 0,
      round: 0,
      picked: null,
      finished: false,
      ageOpen: false,
      bumped: false,
      ...freshRound
    }).run(rollSeed(ListenAndColorMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed, picked: null }),
    ClickedBack: ($) => $.emit(ListenAndColorEvents.RequestedBack()),
    ToggledAge: ($) => $.evolve({ ageOpen: !$.model.ageOpen }),
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      return $.evolve({
        ...freshRound,
        ...session,
        seed: nextSeed($.model.seed),
        round: 0,
        finished: false,
        ageOpen: false,
        bumped: true
      }).run(markLevel(Game, session.level), ...cueIf($.props.preferences.sound, "pop"))
    },
    PickedCrayon: ($, { color }) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const step = $.evolve({ picked: color, needCrayon: false, missed: null })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    TappedPart: ($, { part }) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      if ($.model.picked === null) {
        return $.evolve({ needCrayon: true })
      }
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const round = makeListenRound(level, $.model.seed)
      const sound = $.props.preferences.sound
      const judged = judgeTap(round, $.model.step, part, $.model.picked)
      if (judged !== "fits") {
        const step = $.evolve({
          level,
          mistakes: $.model.mistakes + 1,
          oops: $.model.oops + 1,
          missed: judged === "wrongPart" ? part : "crayon"
        })
        return step.run(...cueIf(sound, "blip"))
      }
      const reached = $.model.step + 1
      if (!isListenDone(round, reached)) {
        const step = $.evolve({ step: reached, missed: null, needCrayon: false })
        const cued = step.run(...cueIf(sound, "pop"))
        return $.props.preferences.voice
          ? cued.run(
              SpeakWords.make({
                words: instruction(textFor($.props.preferences.language), round, reached),
                language: $.props.preferences.language,
                delay: Duration.millis(config.speakDelayMs)
              })
            )
          : cued
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        step: reached,
        missed: null,
        solved: true,
        dealt: level,
        ...played.session,
        round: next,
        finished,
        bumped: up
      })
      const cued = step.run(...markLevelUp(Game, played), ...cueIf(sound, finished || up ? "fanfare" : "pop"))
      return finished ? cued.run(Celebrate.make({})) : cued.run(WaitBeforeNextRound.make({ round: next }))
    },
    CompletedWaitBeforeNextRound: ($, { round }) => {
      if (round !== $.model.round || $.model.finished || !$.model.solved) {
        return $.model
      }
      const seed = nextSeed($.model.seed)
      const step = $.evolve({ ...freshRound, seed, picked: null, bumped: false })
      const level = sessionLevel($.model, savedMarks($.queries.progress), ladder)
      return $.props.preferences.voice
        ? step.run(
            SpeakWords.make({
              words: instruction(textFor($.props.preferences.language), makeListenRound(level, seed), 0),
              language: $.props.preferences.language,
              delay: Duration.millis(config.speakDelayMs)
            })
          )
        : step
    },
    ClickedAgain: ($) =>
      $.evolve({ ...freshRound, seed: nextSeed($.model.seed), picked: null, round: 0, finished: false, bumped: false })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = strings(text)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const round = makeListenRound(model.dealt ?? level, model.seed)
    const target = model.solved ? undefined : round.steps[model.step]
    const said = instruction(text, round, model.step)
    const showColor = round.cue === "both" || round.cue === "color"
    const showPart = round.cue === "both" || round.cue === "part"
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: model.solved ? s.intro : said, preferences: h.props.preferences }
          })
        ),
      LevelMeter(h, { look: "badge", level, label: fill(s.level, { level }), bumped: model.bumped }),
      AgeChip(h, {
        variant: "menu",
        look: "row",
        band: sessionBand(model, saved, ladder),
        open: model.ageOpen,
        label: s.age,
        groupLabel: s.pickAge,
        bandLabel: (band) => fill(s.ageBand, { band }),
        toggle: ListenAndColorMessage.ToggledAge(),
        pick: (band) => ListenAndColorMessage.PickedAge({ band })
      })
    ]
    const stage = loading
      ? []
      : [
          h.div
            .key(`scene-${model.seed}`)
            .class("flex flex-col items-center justify-center gap-[3cqh] size-full py-[2cqh]")
            .children(
              h.div.class("flex-1 min-h-0 w-full grid place-items-center @container-size").children(
                h.div
                  .key("scene")
                  .class(
                    "w-[min(100cqw,132cqh)] p-[1.5cqh] border-3 border-ink rounded-5xl bg-card shadow-hard-5",
                    model.solved && "motion-safe:animate-swirl"
                  )
                  .attrs({ role: "group", "aria-label": model.solved ? s.solved : s.picture })
                  .children(
                    SceneArt(h, {
                      paint: (part) => {
                        const color = paintedColor(round, model.step, part)
                        return color === null ? null : BasicInks[color]
                      },
                      glow: showPart && target !== undefined ? target.part : null,
                      missed:
                        model.missed === null || model.missed === "crayon"
                          ? null
                          : (ScenePartIds.find((part) => part === model.missed) ?? null),
                      oops: model.oops,
                      tap: model.solved || model.finished ? null : (part) => ListenAndColorMessage.TappedPart({ part }),
                      label: (part) => s.parts[part]
                    })
                  )
              ),
              CrayonRow(h, {
                label: s.crayons,
                choices: round.crayons.map((color) => ({
                  id: color,
                  ink: BasicInks[color],
                  label: text.strings.crayons[color]
                })),
                picked: model.picked,
                missed: model.missed === "crayon" ? model.picked : null,
                disabled: model.solved || model.finished,
                pick: (color) => ListenAndColorMessage.PickedCrayon({ color })
              })
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: [
                h.span
                  .key("scene")
                  .class("block w-48 motion-safe:animate-bounce narrow:w-36")
                  .children(
                    SceneArt(h, {
                      paint: (part) => {
                        const color = paintedColor(round, round.steps.length, part)
                        return color === null ? null : BasicInks[color]
                      },
                      glow: null,
                      missed: null,
                      oops: 0,
                      tap: null,
                      label: (part) => s.parts[part]
                    })
                  )
              ],
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: ListenAndColorMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: ListenAndColorMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const cue = (words: string) =>
      h.span
        .class("inline-flex items-center gap-2")
        .children(
          showColor &&
            target !== undefined &&
            h.span
              .key(`swatch-${target.color}`)
              .class("inline-block flex-none size-6 border-2 border-ink rounded-full")
              .style({ background: BasicInks[target.color] }),
          h.span.children(words)
        )
    const bubble = model.solved
      ? Bubble(h, { key: "solved", tone: "bg-mint", icon: "sticker", children: [model.bumped ? s.levelUp : s.solved] })
      : model.missed !== null
        ? Bubble(h, {
            key: `oops-${model.oops}`,
            tone: "bg-blush",
            icon: "ear",
            children: [cue(model.missed === "crayon" ? s.oopsColor : s.oopsPart)]
          })
        : model.needCrayon
          ? Bubble(h, { key: "crayon", tone: "bg-baby", icon: "hand", children: [s.pickCrayon] })
          : Bubble(h, { key: `ask-${model.step}`, tone: "bg-butter", icon: "ear", children: [cue(said)] })
    const steps = round.steps.length
    const side = [
      bubble,
      !model.solved &&
        h.div
          .key("again")
          .class("flex items-center justify-center gap-2 font-display")
          .children(
            SpeakButton(h, { key: `say-${model.seed}-${model.step}`, text: said, preferences: h.props.preferences }),
            h.span.children(fill(s.steps, { done: Math.min(model.step, steps), total: steps }))
          ),
      RoundDots(h, {
        look: "checks",
        done: model.round,
        total: config.roundsPerSession,
        label: fill(s.rounds, { done: model.round, total: config.roundsPerSession })
      })
    ]
    return PanelLayout(h, { header, stage, side })
  }
})

export const ListenAndColorPage = ListenAndColorPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
