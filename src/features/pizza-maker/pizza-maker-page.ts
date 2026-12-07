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
import { PizzaTrims } from "../../constants/pizza-maker.ts"
import { Preferences } from "../../domain/preferences.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { firstMiss, freeSpot, placeTopping, removeTopping } from "../../engine/pizza-maker.ts"
import { nextSeed } from "../../engine/random.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { button, titleFit } from "../../styles/ui.ts"
import { OrderCard } from "./components/order-card.ts"
import { HalfIcon, PizzaArt, ToppingIcon } from "./components/pizza-art.ts"
import {
  Game,
  PizzaMakerEvents,
  PizzaMakerMessage,
  PizzaMakerModel,
  config,
  freshRound,
  orderOf,
  strings
} from "./pizza-maker-message.ts"

const ladder = config.ladder

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(PizzaMakerMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const locked = (model: PizzaMakerModel): boolean => model.solved || model.finished || model.baked

export const PizzaMakerPageNoDeps = Html.component({
  name: "PizzaMakerPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: PizzaMakerModel,
  message: PizzaMakerMessage,
  events: PizzaMakerEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, missed: null, full: false, bumped: false })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      seed: 0,
      round: 0,
      free: false,
      finished: false,
      ageOpen: false,
      bumped: false,
      ...freshRound
    }).run(rollSeed(PizzaMakerMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(PizzaMakerEvents.RequestedBack()),
    ToggledAge: ($) => $.evolve({ ageOpen: !$.model.ageOpen }),
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      return $.evolve({
        ...freshRound,
        ...session,
        seed: nextSeed($.model.seed),
        round: 0,
        free: false,
        finished: false,
        ageOpen: false,
        bumped: true
      }).run(markLevel(Game, session.level), ...cueIf($.props.preferences.sound, "pop"))
    },
    PickedTopping: ($, { topping }) => {
      if (locked($.model)) {
        return $.model
      }
      const order = orderOf($.model, sessionLevel($.model, savedMarks($.queries.progress), ladder))
      const halves = order.halves.length
      const half = Math.min($.model.half, halves - 1)
      if (freeSpot($.model.placed, half, halves) === null) {
        return $.evolve({ full: true, missed: null }).run(...cueIf($.props.preferences.sound, "blip"))
      }
      const step = $.evolve({ placed: placeTopping($.model.placed, topping, half, halves), missed: null, full: false })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    PickedHalf: ($, { half }) => (locked($.model) ? $.model : $.evolve({ half, full: false })),
    TappedPlaced: ($, { index }) =>
      locked($.model)
        ? $.model
        : $.evolve({ placed: removeTopping($.model.placed, index), missed: null, full: false }).run(
            ...cueIf($.props.preferences.sound, "blip")
          ),
    ClickedServe: ($) => {
      if (locked($.model) || $.model.free) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const order = orderOf($.model, level)
      const sound = $.props.preferences.sound
      const miss = firstMiss(order, $.model.placed)
      if (miss !== null) {
        const step = $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: miss, half: miss.half })
        return step.run(...cueIf(sound, "blip"))
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        missed: null,
        full: false,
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
    ClickedFreePizza: ($) => $.evolve({ ...freshRound, free: true, bumped: false }),
    ClickedOrders: ($) => $.evolve({ ...freshRound, free: false, seed: nextSeed($.model.seed), bumped: false }),
    ClickedBake: ($) =>
      !$.model.free || $.model.baked || $.model.placed.length === 0
        ? $.model
        : $.evolve({ baked: true, full: false }).run(...cueIf($.props.preferences.sound, "fanfare")),
    ClickedFreshPizza: ($) => $.evolve({ ...freshRound }),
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
    const order = orderOf(model, level)
    const halves = order.halves.length
    const half = Math.min(model.half, halves - 1)
    const busy = locked(model)
    const toppingName = (topping: keyof typeof s.toppings) => s.toppings[topping]
    const halfLabel = (index: number) => (index === 0 ? s.leftHalf : s.rightHalf)
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: model.free ? s.tipFree : s.intro, preferences: h.props.preferences }
          })
        ),
      !model.free && LevelMeter(h, { look: "badge", level, label: fill(s.level, { level }), bumped: model.bumped }),
      !model.free &&
        AgeChip(h, {
          variant: "menu",
          look: "row",
          band: sessionBand(model, saved, ladder),
          open: model.ageOpen,
          label: s.age,
          groupLabel: s.pickAge,
          bandLabel: (band) => fill(s.ageBand, { band }),
          toggle: PizzaMakerMessage.ToggledAge(),
          pick: (band) => PizzaMakerMessage.PickedAge({ band })
        })
    ]
    const askLabel = (topping: keyof typeof s.toppings, count: number) =>
      fill(s.ask, { topping: toppingName(topping), count })
    const orderLabel = fill(s.orderLabel, {
      items: order.halves
        .map((asks, index) =>
          [
            halves > 1 ? `${halfLabel(index)}: ` : "",
            asks.map((ask) => askLabel(ask.topping, ask.count)).join(", ")
          ].join("")
        )
        .join("; ")
    })
    const halfPicker =
      halves > 1 &&
      h.div
        .key("halves")
        .class("flex gap-2")
        .attrs({ role: "group", "aria-label": s.pickHalf })
        .children(
          Array.from({ length: halves }, (_, index) =>
            h.button
              .key(`half-${index}`)
              .class(
                button("plain"),
                "justify-center size-[clamp(48px,min(10cqw,12cqh),124px)] min-h-0 px-[4px] py-[4px]",
                half === index && "bg-sun"
              )
              .attrs({ type: "button", "aria-label": halfLabel(index), "aria-pressed": String(half === index) })
              .disabled(busy)
              .on("click", PizzaMakerMessage.PickedHalf({ half: index }))
              .children(HalfIcon(h, index, halves))
          )
        )
    const tray = h.div
      .key("tray")
      .class("flex flex-wrap items-center justify-center gap-[clamp(6px,1.6cqw,14px)] w-full")
      .children(
        halfPicker,
        h.div
          .key("toppings")
          .class("flex flex-wrap justify-center gap-[clamp(6px,1.4cqw,12px)]")
          .attrs({ role: "group", "aria-label": s.toppingsLabel })
          .children(
            order.toppings.map((topping) =>
              h.button
                .key(topping)
                .class(
                  button("plain"),
                  "justify-center size-[clamp(52px,min(11cqw,14cqh),150px)] min-h-0 px-[8px] py-[8px]"
                )
                .attrs({ type: "button", "aria-label": fill(s.add, { topping: toppingName(topping) }) })
                .disabled(busy)
                .on("click", PizzaMakerMessage.PickedTopping({ topping }))
                .children(ToppingIcon(h, topping))
            )
          )
      )
    const pizza = h.div
      .key("pizza")
      .class(
        "w-[min(50cqw,74cqh)] aspect-square p-[2%] rounded-full border-3 border-ink shadow-hard-5 tall:w-[min(54cqw,46cqh)]",
        (model.solved || model.baked) && "motion-safe:animate-nudge"
      )
      .style({ background: PizzaTrims.board })
      .attrs({ role: "group", "aria-label": s.yourPizza })
      .children(
        PizzaArt(h, {
          halves,
          placed: model.placed,
          half: halves > 1 && !busy ? half : null,
          baked: model.solved || model.baked,
          remove: busy ? null : (index) => PizzaMakerMessage.TappedPlaced({ index }),
          pickHalf: busy || halves < 2 ? null : (index) => PizzaMakerMessage.PickedHalf({ half: index }),
          removeLabel: (topping) => fill(s.remove, { topping: toppingName(topping) }),
          halfLabel
        })
      )
    const stage = loading
      ? []
      : [
          h.div
            .key(`kitchen-${model.free ? "free" : model.seed}`)
            .class("flex flex-col items-center justify-between gap-[2cqh] size-full py-[1cqh]")
            .children(
              h.div
                .class(
                  "flex items-center justify-center gap-[3cqw] w-full min-h-0 flex-1 tall:flex-col tall:gap-[1.5cqh]"
                )
                .children(
                  !model.free &&
                    OrderCard(h, {
                      order,
                      title: s.order,
                      label: orderLabel,
                      missed: model.missed,
                      oops: model.oops,
                      half: halves > 1 && !busy ? half : null,
                      askLabel
                    }),
                  pizza
                ),
              tray
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: [
                h.span
                  .key("pizza")
                  .class("block size-24 motion-safe:animate-bounce narrow:size-18")
                  .children(
                    PizzaArt(h, {
                      halves,
                      placed: model.placed,
                      half: null,
                      baked: true,
                      remove: null,
                      pickHalf: null,
                      removeLabel: () => "",
                      halfLabel
                    })
                  )
              ],
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: PizzaMakerMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: PizzaMakerMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const missName = model.missed === null ? "" : toppingName(model.missed.topping)
    const bubble = model.solved
      ? Bubble(h, { key: "solved", tone: "bg-mint", icon: "sticker", children: [model.bumped ? s.levelUp : s.solved] })
      : model.baked
        ? Bubble(h, { key: "baked", tone: "bg-mint", icon: "pizza", children: [s.baked] })
        : model.full
          ? Bubble(h, { key: "full", tone: "bg-blush", icon: "eye", children: [s.full] })
          : model.missed !== null
            ? Bubble(h, {
                key: `oops-${model.oops}`,
                tone: "bg-blush",
                icon: "eye",
                children: [
                  halves > 1
                    ? fill(s.oopsHalf, { topping: missName, half: halfLabel(model.missed.half) })
                    : fill(s.oops, { topping: missName })
                ]
              })
            : Bubble(h, {
                key: model.free ? "free" : `tip-${halves}`,
                tone: "bg-butter",
                icon: "pizza",
                children: [model.free ? s.tipFree : halves > 1 ? s.tipHalves : s.tip]
              })
    const actions = model.free
      ? [
          model.baked
            ? PanelButton(h, {
                icon: "plus",
                label: s.freshPizza,
                message: PizzaMakerMessage.ClickedFreshPizza(),
                tone: "primary",
                big: true
              })
            : PanelButton(h, {
                icon: "check",
                label: s.bake,
                message: PizzaMakerMessage.ClickedBake(),
                tone: "done",
                big: true,
                glow: model.placed.length > 0,
                disabled: model.placed.length === 0
              }),
          PanelButton(h, { icon: "book", label: s.orders, message: PizzaMakerMessage.ClickedOrders() })
        ]
      : [
          PanelButton(h, {
            icon: "check",
            label: s.serve,
            message: PizzaMakerMessage.ClickedServe(),
            tone: "done",
            big: true,
            glow: model.placed.length > 0 && !busy,
            disabled: busy || model.placed.length === 0
          }),
          PanelButton(h, {
            icon: "sparkle",
            label: s.freePizza,
            message: PizzaMakerMessage.ClickedFreePizza(),
            disabled: model.finished
          })
        ]
    const side = [
      bubble,
      h.div.key("actions").class("grid gap-2 tall:grid-flow-col tall:auto-cols-fr").children(actions),
      !model.free &&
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

export const PizzaMakerPage = PizzaMakerPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
