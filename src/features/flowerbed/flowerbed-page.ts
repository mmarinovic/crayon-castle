import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Celebrate } from "../../commands/celebrate.ts"
import { GameProgressLayer, markLevel, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { Bubble, PanelButton } from "../../components/game-kit/brain-kit.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { Preferences } from "../../domain/preferences.ts"
import { flowerFits, isPlanted, makeFlowerRound, missKind } from "../../engine/flowerbed.ts"
import type { Flower } from "../../engine/flowerbed.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { nextSeed } from "../../engine/random.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { button, titleFit } from "../../styles/ui.ts"
import { AskIcon, FlowerIcon, PlanterArt } from "./components/flower-art.ts"
import {
  FlowerbedEvents,
  FlowerbedMessage,
  FlowerbedModel,
  Game,
  config,
  freshRound,
  strings
} from "./flowerbed-message.ts"

const ladder = config.ladder

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(FlowerbedMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

export const FlowerbedPageNoDeps = Html.component({
  name: "FlowerbedPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: FlowerbedModel,
  message: FlowerbedMessage,
  events: FlowerbedEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, missed: null, missKind: null, bumped: false })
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
    }).run(rollSeed(FlowerbedMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(FlowerbedEvents.RequestedBack()),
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
    PickedFlower: ($, { choice }) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const round = makeFlowerRound(level, $.model.seed)
      const flower = round.choices[choice]
      if (flower === undefined || isPlanted(round, $.model.planted)) {
        return $.model
      }
      const sound = $.props.preferences.sound
      if (!flowerFits(round, $.model.planted, flower)) {
        const step = $.evolve({
          mistakes: $.model.mistakes + 1,
          oops: $.model.oops + 1,
          missed: choice,
          missKind: missKind(round, $.model.planted, flower)
        })
        return step.run(...cueIf(sound, "blip"))
      }
      const planted = $.model.planted + 1
      if (!isPlanted(round, planted)) {
        return $.evolve({ planted, missed: null, missKind: null }).run(...cueIf(sound, "pop"))
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        planted,
        missed: null,
        missKind: null,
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
    const round = makeFlowerRound(model.dealt ?? level, model.seed)
    const flowerName = (flower: Flower): string =>
      round.heights
        ? fill(flower.tall ? s.tallFlower : s.shortFlower, { color: s.colors[flower.color] })
        : fill(s.flower, { color: s.colors[flower.color] })
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: round.pattern ? s.tipPattern : s.intro, preferences: h.props.preferences }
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
        toggle: FlowerbedMessage.ToggledAge(),
        pick: (band) => FlowerbedMessage.PickedAge({ band })
      })
    ]
    const planLabel = fill(s.planLabel, {
      flowers: round.plan.map((flower, index) => (index < round.shown ? flowerName(flower) : "?")).join(", ")
    })
    const plan = h.div
      .key("plan")
      .class(
        "flex-none flex flex-col items-center gap-1 max-w-[40cqw] px-3 py-2 border-3 border-ink rounded-3xl bg-cream shadow-hard-3 -rotate-1 tall:max-w-full"
      )
      .attrs({ role: "img", "aria-label": planLabel })
      .children(
        h.span
          .class("font-display text-[clamp(0.9rem,2.4cqh,1.6rem)] leading-none")
          .children(round.pattern ? s.rule : s.plan),
        h.div.class("flex items-end gap-[clamp(2px,0.8cqw,8px)]").children(
          round.plan.map((flower, index) =>
            h.span
              .key(`plan-${index}`)
              .class(
                "block w-[clamp(26px,min(5.4cqw,13cqh),120px)] aspect-[40/100] rounded-xl tall:w-[clamp(26px,min(9cqw,8cqh),52px)]",
                index === model.planted && !model.solved && "bg-butter outline-3 outline-ink outline-dashed"
              )
              .children(index < round.shown || index < model.planted ? FlowerIcon(h, flower) : AskIcon(h))
          )
        )
      )
    const planter = h.div
      .key("planter")
      .class(
        "relative self-stretch min-w-0 min-h-0 aspect-(--planter) tall:aspect-auto tall:flex-1",
        model.solved && "motion-safe:animate-nudge"
      )
      .style({ "--planter": `${round.plan.length * 50 + 24} / 160` })
      .attrs({ role: "img", "aria-label": model.solved ? s.solved : s.planter })
      .children(
        h.div
          .class("absolute inset-0")
          .children(PlanterArt(h, { plan: round.plan, planted: model.planted, open: model.solved }))
      )
    const tray = h.div
      .key(`tray-${model.seed}`)
      .class("flex flex-wrap items-end justify-center gap-[clamp(6px,1.6cqw,14px)] w-full")
      .attrs({ role: "group", "aria-label": s.tray })
      .children(
        round.choices.map((flower, choice) =>
          h.button
            .key(`${choice}-${model.missed === choice ? model.oops : 0}`)
            .class(
              button("plain"),
              "justify-center w-[clamp(46px,min(10cqw,12cqh),140px)] h-[clamp(74px,min(17cqw,19cqh),224px)] min-h-0 px-[4px] py-[4px]",
              model.missed === choice && "motion-safe:animate-swirl bg-blush"
            )
            .attrs({ type: "button", "aria-label": flowerName(flower) })
            .disabled(model.solved || model.finished)
            .on("click", FlowerbedMessage.PickedFlower({ choice }))
            .children(FlowerIcon(h, flower))
        )
      )
    const stage = loading
      ? []
      : [
          h.div
            .key(`garden-${model.seed}`)
            .class("flex flex-col items-center justify-between gap-[1.5cqh] size-full py-[1cqh]")
            .children(
              h.div
                .class(
                  "flex items-center justify-center gap-[3cqw] w-full max-w-[min(100cqw,160cqh)] min-h-0 flex-1 tall:flex-col tall:max-w-[min(92cqw,120cqh)] tall:gap-[1.5cqh]"
                )
                .children(plan, planter),
              tray
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: [
                h.span
                  .key("planter")
                  .class("block w-40 motion-safe:animate-bounce narrow:w-32")
                  .style({ aspectRatio: `${round.plan.length * 50 + 24} / 160` })
                  .children(PlanterArt(h, { plan: round.plan, planted: round.plan.length, open: true }))
              ],
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: FlowerbedMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: FlowerbedMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const bubble = model.solved
      ? Bubble(h, { key: "solved", tone: "bg-mint", icon: "flower", children: [model.bumped ? s.levelUp : s.solved] })
      : model.missed !== null
        ? Bubble(h, {
            key: `oops-${model.oops}`,
            tone: "bg-blush",
            icon: "eye",
            children: [model.missKind === "height" ? s.oopsHeight : round.pattern ? s.oopsPattern : s.oops]
          })
        : Bubble(h, {
            key: `tip-${model.planted === 0 ? "first" : "next"}`,
            tone: "bg-butter",
            icon: "planter",
            children: [
              round.pattern && model.planted >= round.shown
                ? s.tipPattern
                : model.planted === 0
                  ? s.tipFirst
                  : s.tipNext
            ]
          })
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

export const FlowerbedPage = FlowerbedPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
