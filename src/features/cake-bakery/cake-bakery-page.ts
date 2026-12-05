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
import { FlavorIds, FlavorInks } from "../../constants/cake-bakery.ts"
import { Preferences } from "../../domain/preferences.ts"
import { candlesFit, clampCandles, layerFits, layersDone, makeCakeOrder } from "../../engine/cake-bakery.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, plural, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { nextSeed } from "../../engine/random.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { button, titleFit } from "../../styles/ui.ts"
import { CakeArt } from "./components/cake-art.ts"

const Game = "cake-bakery" as const
const config = AppConfig.cakeBakery
const ladder = config.ladder

const CakeBakeryMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedFlavor: { flavor: Schema.Literals(FlavorIds) },
  AddedCandle: {},
  RemovedCandle: {},
  ClickedServe: {},
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
type CakeBakeryMessage = typeof CakeBakeryMessage.Type

export const CakeBakeryEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const CakeBakeryModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  built: Schema.Number,
  candles: Schema.Number,
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.String),
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
type CakeBakeryModel = typeof CakeBakeryModel.Type

const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(CakeBakeryMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = { built: 0, candles: 0, mistakes: 0, oops: 0, missed: null, solved: false } as const

const strings = (text: Text) => text.strings.games[Game]

export const CakeBakeryPageNoDeps = Html.component({
  name: "CakeBakeryPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: CakeBakeryModel,
  message: CakeBakeryMessage,
  events: CakeBakeryEvents,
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
    }).run(rollSeed(CakeBakeryMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(CakeBakeryEvents.RequestedBack()),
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
    PickedFlavor: ($, { flavor }) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const level = sessionLevel($.model, savedMarks($.queries.progress), ladder)
      const order = makeCakeOrder(level, $.model.seed)
      if (layersDone(order, $.model.built)) {
        return $.model
      }
      const sound = $.props.preferences.sound
      if (!layerFits(order, $.model.built, flavor)) {
        const step = $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: flavor })
        return step.run(...cueIf(sound, "blip"))
      }
      const step = $.evolve({ built: $.model.built + 1, missed: null })
      return step.run(...cueIf(sound, "pop"))
    },
    AddedCandle: ($) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const step = $.evolve({ candles: clampCandles($.model.candles + 1), missed: null })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    RemovedCandle: ($) =>
      $.model.solved || $.model.finished
        ? $.model
        : $.evolve({ candles: clampCandles($.model.candles - 1), missed: null }),
    ClickedServe: ($) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const order = makeCakeOrder(level, $.model.seed)
      const sound = $.props.preferences.sound
      if (!layersDone(order, $.model.built)) {
        return $.model
      }
      if (!candlesFit(order, $.model.candles)) {
        const step = $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: "candles" })
        return step.run(...cueIf(sound, "blip"))
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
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
    const order = makeCakeOrder(level, model.seed)
    const stacking = !layersDone(order, model.built)
    const built = order.layers.slice(0, model.built)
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
        toggle: CakeBakeryMessage.ToggledAge(),
        pick: (band) => CakeBakeryMessage.PickedAge({ band })
      })
    ]
    const orderLabel = fill(s.orderLabel, {
      layers: order.layers.map((flavor) => s.flavors[flavor]).join(", "),
      candles: plural(text, s.candleCount, order.candles)
    })
    const controls = stacking
      ? h.div
          .key("flavors")
          .class("flex flex-wrap justify-center gap-[clamp(6px,1.6cqw,14px)] w-full")
          .attrs({ role: "group", "aria-label": s.flavorsLabel })
          .children(
            order.flavors.map((flavor) =>
              h.button
                .key(`${flavor}-${model.missed === flavor ? model.oops : 0}`)
                .class(
                  button("plain", "flex-col gap-1"),
                  "min-w-[clamp(64px,13cqw,110px)] min-h-0 px-2 py-1.5 text-[clamp(0.8rem,2.2cqw,1rem)]",
                  model.missed === flavor && "motion-safe:animate-swirl bg-blush"
                )
                .attrs({ type: "button", "aria-label": s.flavors[flavor] })
                .disabled(model.solved || model.finished)
                .on("click", CakeBakeryMessage.PickedFlavor({ flavor }))
                .children(
                  h.span
                    .class("block w-[clamp(40px,8cqw,64px)] h-[clamp(18px,4cqh,28px)] border-3 border-ink rounded-lg")
                    .style({ background: FlavorInks[flavor] }),
                  h.span.class("font-display leading-none").children(s.flavors[flavor])
                )
            )
          )
      : h.div
          .key("candles")
          .class("flex flex-wrap items-center justify-center gap-3 w-full max-w-[560px]")
          .children(
            PanelButton(h, {
              icon: "minus",
              label: s.removeCandle,
              message: CakeBakeryMessage.RemovedCandle(),
              disabled: model.solved || model.finished || model.candles === 0,
              iconOnly: true
            }),
            h.span
              .key(`count-${model.candles}`)
              .class(
                "grid place-items-center min-w-16 h-14 px-3 border-3 border-ink rounded-2xl bg-card font-display text-[1.8rem] shadow-hard-3 motion-safe:animate-swirl"
              )
              .attrs({ role: "status", "aria-label": plural(text, s.candleCount, model.candles) })
              .children(String(model.candles)),
            PanelButton(h, {
              icon: "plus",
              label: s.addCandle,
              message: CakeBakeryMessage.AddedCandle(),
              disabled: model.solved || model.finished,
              iconOnly: true
            }),
            PanelButton(h, {
              icon: "check",
              label: s.serve,
              message: CakeBakeryMessage.ClickedServe(),
              tone: "done",
              big: true,
              glow: model.candles > 0 && !model.solved,
              disabled: model.solved || model.finished
            })
          )
    const stage = loading
      ? []
      : [
          h.div
            .key(`bakery-${model.seed}`)
            .class("flex flex-col items-center justify-between gap-[2cqh] size-full py-[1cqh]")
            .children(
              h.div.class("flex items-center justify-center gap-[3cqw] w-full min-h-0 flex-1").children(
                h.div
                  .key("order")
                  .class(
                    "flex flex-col items-center gap-1 w-[min(30cqw,34cqh)] p-2 border-3 border-ink rounded-3xl bg-cream shadow-hard-3 -rotate-2"
                  )
                  .attrs({ role: "img", "aria-label": orderLabel })
                  .children(
                    h.span.class("font-display text-[clamp(0.9rem,2.4cqh,1.2rem)] leading-none").children(s.order),
                    h.div.class("w-full aspect-square").children(
                      CakeArt(h, {
                        layers: order.layers,
                        slots: order.layers.length,
                        candles: order.number ? 0 : order.candles,
                        digit: order.number ? order.candles : null,
                        lit: false
                      })
                    )
                  ),
                h.div
                  .key("plate")
                  .class(
                    "w-[min(52cqw,58cqh)] aspect-square p-2 border-3 border-ink rounded-5xl bg-card shadow-hard-5",
                    model.solved && "motion-safe:animate-bounce"
                  )
                  .attrs({ role: "img", "aria-label": s.yourCake })
                  .children(
                    CakeArt(h, {
                      layers: built,
                      slots: order.layers.length,
                      candles: model.candles,
                      digit: null,
                      lit: model.solved
                    })
                  )
              ),
              controls
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: [
                h.span
                  .key("cake")
                  .class("block size-28 motion-safe:animate-bounce narrow:size-20")
                  .children(
                    CakeArt(h, {
                      layers: order.layers,
                      slots: order.layers.length,
                      candles: order.candles,
                      digit: null,
                      lit: true
                    })
                  )
              ],
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: CakeBakeryMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: CakeBakeryMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const bubble = model.solved
      ? Bubble(h, { key: "solved", tone: "bg-mint", icon: "sticker", children: [model.bumped ? s.levelUp : s.solved] })
      : model.missed === "candles"
        ? Bubble(h, {
            key: `oops-${model.oops}`,
            tone: "bg-blush",
            icon: "eye",
            children: [order.number ? s.oopsNumber : s.oopsCandles]
          })
        : model.missed !== null
          ? Bubble(h, { key: `oops-${model.oops}`, tone: "bg-blush", icon: "eye", children: [s.oopsLayer] })
          : stacking
            ? Bubble(h, {
                key: "layers",
                tone: "bg-butter",
                icon: "cake",
                children: [model.built === 0 ? s.tipBottom : s.tipLayer]
              })
            : Bubble(h, {
                key: "candles",
                tone: "bg-baby",
                icon: "cake",
                children: [order.number ? s.tipNumber : s.tipCandles]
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

export const CakeBakeryPage = CakeBakeryPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
