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
import { AppConfig } from "../../config.ts"
import { BasicInks } from "../../constants/basic-colors.ts"
import { ScarfColors } from "../../constants/snowman-stack.ts"
import { Preferences } from "../../domain/preferences.ts"
import { ballFits, isStacked, makeSnowRound, stackedBalls } from "../../engine/snowman-stack.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { nextSeed } from "../../engine/random.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"
import { CrayonRow } from "../../components/game-kit/crayon-row.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { BallArt, SnowmanArt } from "./components/snow-art.ts"

const Game = "snowman-stack" as const
const config = AppConfig.snowmanStack
const ladder = config.ladder

const SnowmanStackMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  TappedBall: { ball: Schema.Number },
  PickedScarf: { color: Schema.String },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
type SnowmanStackMessage = typeof SnowmanStackMessage.Type

export const SnowmanStackEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const SnowmanStackModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  stacked: Schema.Array(Schema.Number),
  scarf: Schema.NullOr(Schema.String),
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.Number),
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
type SnowmanStackModel = typeof SnowmanStackModel.Type

const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(SnowmanStackMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = { stacked: [], scarf: null, mistakes: 0, oops: 0, missed: null, solved: false } as const

const strings = (text: Text) => text.strings.games[Game]

export const SnowmanStackPageNoDeps = Html.component({
  name: "SnowmanStackPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: SnowmanStackModel,
  message: SnowmanStackMessage,
  events: SnowmanStackEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, missed: null, bumped: false })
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
    }).run(rollSeed(SnowmanStackMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(SnowmanStackEvents.RequestedBack()),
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
    TappedBall: ($, { ball }) => {
      if ($.model.solved || $.model.finished || $.model.stacked.includes(ball)) {
        return $.model
      }
      const level = sessionLevel($.model, savedMarks($.queries.progress), ladder)
      const round = makeSnowRound(level, $.model.seed)
      if (isStacked(round, $.model.stacked)) {
        return $.model
      }
      const sound = $.props.preferences.sound
      if (!ballFits(round, $.model.stacked, ball)) {
        const step = $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: ball })
        return step.run(...cueIf(sound, "blip"))
      }
      const step = $.evolve({ stacked: [...$.model.stacked, ball], missed: null })
      return step.run(...cueIf(sound, "pop"))
    },
    PickedScarf: ($, { color }) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const round = makeSnowRound(level, $.model.seed)
      if (!isStacked(round, $.model.stacked)) {
        return $.model
      }
      const sound = $.props.preferences.sound
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        scarf: color,
        missed: null,
        solved: true,
        ...played.session,
        round: next,
        finished,
        bumped: up
      })
      const cued = step.run(...markLevelUp(Game, played), ...cueIf(sound, finished || up ? "fanfare" : "pop"))
      return finished ? cued.run(Celebrate.make({})) : cued.run(WaitBeforeNextRound.make({ round: next }))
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
    const round = makeSnowRound(level, model.seed)
    const stacking = !isStacked(round, model.stacked)
    const sizes = stackedBalls(round, model.stacked).map((ball) => ball.size)
    const scarfInk =
      model.scarf === null ? null : BasicInks[ScarfColors.find((color) => color === model.scarf) ?? "red"]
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
        toggle: SnowmanStackMessage.ToggledAge(),
        pick: (band) => SnowmanStackMessage.PickedAge({ band })
      })
    ]
    const left = round.balls.filter((ball) => !model.stacked.includes(ball.id))
    const controls = stacking
      ? h.div
          .key("field")
          .class("flex flex-wrap items-end justify-center gap-[clamp(6px,2cqw,20px)] w-full min-h-[24cqmin]")
          .attrs({ role: "group", "aria-label": s.balls })
          .children(
            left.map((ball) =>
              h.button
                .key(`${ball.id}-${model.missed === ball.id ? model.oops : 0}`)
                .class(
                  "aspect-square p-0 border-0 rounded-full bg-transparent transition-transform duration-150 active:scale-95 motion-reduce:transition-none",
                  model.missed === ball.id && "motion-safe:animate-swirl"
                )
                .style({ width: `${(ball.size * 32).toFixed(1)}cqmin` })
                .attrs({ type: "button", "aria-label": fill(s.ball, { size: Math.round(ball.size * 100) }) })
                .disabled(model.solved || model.finished)
                .on("click", SnowmanStackMessage.TappedBall({ ball: ball.id }))
                .children(BallArt(h))
            )
          )
      : CrayonRow(h, {
          label: s.scarves,
          choices: ScarfColors.slice(0, config.scarves).map((color) => ({
            id: color,
            ink: BasicInks[color],
            label: text.strings.crayons[color]
          })),
          picked: model.scarf,
          missed: null,
          disabled: model.solved || model.finished,
          pick: (color) => SnowmanStackMessage.PickedScarf({ color })
        })
    const stage = loading
      ? []
      : [
          h.div
            .key(`yard-${model.seed}`)
            .class("flex items-end justify-center gap-[3cqw] size-full py-[1cqh] tall:flex-col tall:items-center")
            .children(
              h.div
                .key("snowman")
                .class(
                  "h-full max-h-[min(100cqh,80cqw)] aspect-[200/300] p-2 border-3 border-ink rounded-5xl bg-[#CFE6FF] shadow-hard-5 tall:h-auto tall:w-[min(46cqw,40cqh)]",
                  model.solved && "motion-safe:animate-bounce"
                )
                .attrs({ role: "img", "aria-label": model.solved ? s.solved : s.snowman })
                .children(SnowmanArt(h, { sizes, total: round.balls.length, scarf: scarfInk, dressed: model.solved })),
              h.div.class("flex-1 grid place-items-center min-w-0 w-full").children(controls)
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: [
                h.span
                  .key("snowman")
                  .class("block w-20 aspect-[200/300] motion-safe:animate-bounce narrow:w-16")
                  .children(SnowmanArt(h, { sizes, total: round.balls.length, scarf: scarfInk, dressed: true }))
              ],
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: SnowmanStackMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: SnowmanStackMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const bubble = model.solved
      ? Bubble(h, { key: "solved", tone: "bg-mint", icon: "sticker", children: [model.bumped ? s.levelUp : s.solved] })
      : model.missed !== null
        ? Bubble(h, { key: `oops-${model.oops}`, tone: "bg-blush", icon: "eye", children: [s.oops] })
        : stacking
          ? Bubble(h, {
              key: `tip-${model.stacked.length}`,
              tone: "bg-butter",
              icon: "snowman",
              children: [model.stacked.length === 0 ? s.tipFirst : left.length === 1 ? s.tipLast : s.tipNext]
            })
          : Bubble(h, { key: "scarf", tone: "bg-baby", icon: "snowman", children: [s.tipScarf] })
    const side = [
      bubble,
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

export const SnowmanStackPage = SnowmanStackPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
