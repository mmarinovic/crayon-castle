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
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { AppConfig } from "../../config.ts"
import { BeadColorIds } from "../../constants/bead-patterns.ts"
import type { BeadColor } from "../../constants/bead-patterns.ts"
import { Preferences } from "../../domain/preferences.ts"
import { beadLevel, fitsNext, isStrung, makeBeadRound, nextBlank, shownBead } from "../../engine/bead-patterns.ts"
import type { BeadRound } from "../../engine/bead-patterns.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { nextSeed } from "../../engine/random.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"
import { BeadArt, BeadRow } from "./components/bead-art.ts"

const Game = "bead-patterns" as const
const config = AppConfig.beadPatterns
const ladder = config.ladder

const BeadColorSchema = Schema.Literals(BeadColorIds)

export const BeadPatternsMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedBead: { color: BeadColorSchema },
  ClickedHint: {},
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
type BeadPatternsMessage = typeof BeadPatternsMessage.Type

export const BeadPatternsEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const BeadPatternsModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  dealt: Schema.NullOr(Schema.Number),
  round: Schema.Number,
  filled: Schema.Number,
  mistakes: Schema.Number,
  oops: Schema.Number,
  hinted: Schema.Boolean,
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
type BeadPatternsModel = typeof BeadPatternsModel.Type

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(BeadPatternsMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = { filled: 0, mistakes: 0, oops: 0, hinted: false, solved: false, dealt: null } as const

const strings = (text: Text) => text.strings.games["bead-patterns"]

const colorName = (text: Text, color: BeadColor): string => strings(text).colors[color]

const rowLabel = (text: Text, round: BeadRound, filled: number): string =>
  round.beads
    .map((_, index) => {
      const shown = shownBead(round, filled, index)
      return shown === null
        ? fill(strings(text).gap, { number: index + 1 })
        : fill(strings(text).bead, { number: index + 1, color: colorName(text, shown) })
    })
    .join(", ")

export const BeadPatternsPageNoDeps = Html.component({
  name: "BeadPatternsPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: BeadPatternsModel,
  message: BeadPatternsMessage,
  events: BeadPatternsEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, oops: 0, bumped: false })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      seed: 0,
      round: 0,
      finished: false,
      ageOpen: false,
      bumped: false,
      ...freshRound
    }).run(rollSeed(BeadPatternsMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(BeadPatternsEvents.RequestedBack()),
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
    PickedBead: ($, { color }) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const round = makeBeadRound(level, $.model.seed)
      const sound = $.props.preferences.sound
      if (!fitsNext(round, $.model.filled, color)) {
        const step = $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1 })
        return step.run(...cueIf(sound, "blip"))
      }
      const filled = $.model.filled + 1
      if (!isStrung(round, filled)) {
        const step = $.evolve({ filled, hinted: false })
        return step.run(...cueIf(sound, "pop"))
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        filled,
        hinted: false,
        solved: true,
        ...played.session,
        dealt: level,
        round: next,
        finished,
        bumped: up
      })
      const cued = step.run(...markLevelUp(Game, played), ...cueIf(sound, finished || up ? "fanfare" : "pop"))
      return finished ? cued.run(Celebrate.make({})) : cued.run(WaitBeforeNextRound.make({ round: next }))
    },
    ClickedHint: ($) => {
      if ($.model.solved || $.model.finished || $.model.hinted) {
        return $.model
      }
      const step = $.evolve({ hinted: true, mistakes: $.model.mistakes + 1 })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    CompletedWaitBeforeNextRound: ($, { round }) =>
      round !== $.model.round || $.model.finished || !$.model.solved
        ? $.model
        : $.evolve({ ...freshRound, seed: nextSeed($.model.seed), bumped: false }),
    ClickedAgain: ($) =>
      $.evolve({ ...freshRound, seed: nextSeed($.model.seed), round: 0, finished: false, bumped: false })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = strings(text)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const round = makeBeadRound(model.dealt ?? level, model.seed)
    const gap = nextBlank(round, model.filled)
    const wanted = gap === null ? null : (round.beads[gap] ?? null)
    const middle = beadLevel(model.dealt ?? level).middle
    const glowHint = model.oops >= config.hintAfter && !model.hinted && !model.solved
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: s.intro, preferences: h.props.preferences }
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
        toggle: BeadPatternsMessage.ToggledAge(),
        pick: (band) => BeadPatternsMessage.PickedAge({ band })
      })
    ]
    const label = `${s.string}: ${rowLabel(text, round, model.filled)}`
    const slots = round.beads.map((_, index) => ({
      color: shownBead(round, model.filled, index),
      next: index === gap && !model.solved
    }))
    const lineCount = Math.ceil(slots.length / config.beadsPerLine)
    const perLine = Math.ceil(slots.length / lineCount)
    const lines = Array.from({ length: lineCount }, (_, index) => slots.slice(index * perLine, (index + 1) * perLine))
    const stage = loading
      ? []
      : [
          h.div
            .key(`row-${model.seed}`)
            .class("w-full max-w-[1500px] px-2 motion-safe:animate-swirl tall:hidden")
            .children(BeadRow(h, { label, cheer: model.solved, slots })),
          h.div
            .key(`rows-${model.seed}`)
            .class("hidden flex-col justify-center gap-[2cqh] w-full h-full motion-safe:animate-swirl tall:flex")
            .children(
              lines.map((line, index) =>
                h.div
                  .key(String(index))
                  .class("flex justify-center [&>svg]:max-h-(--line-height)")
                  .style({ "--line-height": `${Math.floor(92 / lineCount)}cqh` })
                  .children(BeadRow(h, { label, cheer: model.solved, slots: line, columns: perLine }))
              )
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: round.beads.slice(0, 5).map((color, index) =>
                h.svg
                  .key(String(index))
                  .class("size-14 motion-safe:animate-bounce narrow:size-11")
                  .attrs({ viewBox: "-40 -40 80 80", "aria-hidden": "true" })
                  .children(BeadArt(h, color, 34))
              ),
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: BeadPatternsMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: BeadPatternsMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const bubble = model.solved
      ? Bubble(h, { key: "solved", tone: "bg-mint", icon: "sticker", children: [model.bumped ? s.levelUp : s.solved] })
      : model.oops > 0
        ? Bubble(h, { key: `oops-${model.oops}`, tone: "bg-blush", icon: "eye", children: [s.oops] })
        : Bubble(h, {
            key: `tip-${middle}`,
            tone: "bg-butter",
            icon: "beads",
            children: [middle ? s.tipMiddle : s.tip]
          })
    const pots = h.div
      .key(`pots-${model.seed}`)
      .class("flex flex-wrap justify-center gap-2.5 tall:gap-2")
      .attrs({ role: "group", "aria-label": s.pots })
      .children(
        round.choices.map((color) =>
          h.button
            .key(color)
            .class(
              "grid place-items-center size-[76px] p-1.5 border-3 border-ink rounded-full bg-cream shadow-hard-3 transition-transform duration-150 active:scale-90 active:shadow-hard-2 motion-reduce:transition-none disabled:opacity-40 tall:size-[64px]",
              model.hinted && color === wanted && "outline-4 outline-offset-2 outline-sun motion-safe:animate-bounce"
            )
            .attrs({ type: "button", "aria-label": fill(s.pick, { color: colorName(text, color) }) })
            .disabled(model.solved || model.finished || loading)
            .on("click", BeadPatternsMessage.PickedBead({ color }))
            .children(
              h.svg
                .class("size-full")
                .attrs({ viewBox: "-40 -40 80 80", "aria-hidden": "true" })
                .children(BeadArt(h, color, 34))
            )
        )
      )
    const side = [
      bubble,
      pots,
      h.div
        .key("actions")
        .class("grid grid-cols-1 gap-2 tall:flex", glowHint && "motion-safe:animate-nudge")
        .children(
          PanelButton(h, {
            icon: "bulb",
            label: s.hint,
            message: BeadPatternsMessage.ClickedHint(),
            tone: glowHint ? "primary" : "plain",
            disabled: model.solved || model.finished || model.hinted
          })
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

export const BeadPatternsPage = BeadPatternsPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
