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
import { BubbleTrims } from "../../constants/bubble-pop.ts"
import { ShadeInks } from "../../constants/named-shades.ts"
import { Preferences } from "../../domain/preferences.ts"
import { bubbleFits, isPopDone, makeBubbleRound, poppedTargets } from "../../engine/bubble-pop.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, plural, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { nextSeed } from "../../engine/random.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit, ui } from "../../styles/ui.ts"
import { BubbleArt } from "./components/bubble-art.ts"

const Game = "bubble-pop" as const
const config = AppConfig.bubblePop
const ladder = config.ladder

export const BubblePopMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  TappedBubble: { bubble: Schema.Number },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
type BubblePopMessage = typeof BubblePopMessage.Type

export const BubblePopEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const BubblePopModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  dealt: Schema.NullOr(Schema.Number),
  popped: Schema.Array(Schema.Number),
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.Number),
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
type BubblePopModel = typeof BubblePopModel.Type

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(BubblePopMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = { popped: [], mistakes: 0, oops: 0, missed: null, solved: false, dealt: null } as const

const strings = (text: Text) => text.strings.games[Game]

export const BubblePopPageNoDeps = Html.component({
  name: "BubblePopPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: BubblePopModel,
  message: BubblePopMessage,
  events: BubblePopEvents,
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
    }).run(rollSeed(BubblePopMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(BubblePopEvents.RequestedBack()),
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
    TappedBubble: ($, { bubble }) => {
      if ($.model.solved || $.model.finished || $.model.popped.includes(bubble)) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const round = makeBubbleRound(sessionLevel($.model, saved, ladder), $.model.seed)
      const sound = $.props.preferences.sound
      if (!bubbleFits(round, $.model.popped, bubble)) {
        const step = $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: bubble })
        return step.run(...cueIf(sound, "blip"))
      }
      const popped = [...$.model.popped, bubble]
      if (!isPopDone(round, popped)) {
        return $.evolve({ popped, missed: null }).run(...cueIf(sound, "pop"))
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        ...played.session,
        dealt: sessionLevel($.model, saved, ladder),
        popped,
        missed: null,
        solved: true,
        round: next,
        finished,
        bumped: up
      }).run(...markLevelUp(Game, played), ...cueIf(sound, finished || up ? "fanfare" : "pop"))
      return finished ? step.run(Celebrate.make({})) : step.run(WaitBeforeNextRound.make({ round: next }))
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
    const dealt = model.dealt ?? level
    const round = makeBubbleRound(dealt, model.seed)
    const ink = ShadeInks[round.target]
    const got = poppedTargets(round, model.popped)
    const askText = plural(text, s.ask, round.count, { color: s.colorNames[round.target] })
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: askText, preferences: h.props.preferences }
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
        toggle: BubblePopMessage.ToggledAge(),
        pick: (band) => BubblePopMessage.PickedAge({ band })
      })
    ]
    const want = h.div
      .key("want")
      .class(`flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5 ${ui.strip}`)
      .attrs({ role: "img", "aria-label": fill(s.wantLabel, { want: askText, got }) })
      .children(
        Array.from({ length: round.count }, (_, slot) =>
          h.span
            .key(`slot-${slot}`)
            .class("block size-[clamp(30px,6.5cqh,48px)]", slot < got && "motion-safe:animate-swirl")
            .children(BubbleArt(h, ink, { ghost: slot >= got }))
        )
      )
    const stage = loading
      ? []
      : [
          h.div
            .key(`bubbles-${model.seed}`)
            .class("flex flex-col items-center gap-[2cqh] size-full py-[1cqh]")
            .children(
              want,
              h.div
                .key("water")
                .class("relative flex-1 w-full min-h-0 border-3 border-ink rounded-4xl shadow-hard-5 overflow-hidden")
                .style({ background: BubbleTrims.water })
                .attrs({ role: "group", "aria-label": s.water })
                .children(
                  round.bubbles
                    .filter((bubble) => !model.popped.includes(bubble.id))
                    .map((bubble) =>
                      h.button
                        .key(`bubble-${bubble.id}`)
                        .class(
                          "absolute -translate-x-1/2 aspect-square p-0 border-0 bg-transparent motion-safe:animate-rise"
                        )
                        .style({
                          left: `${bubble.x}%`,
                          top: `${Math.round(72 - bubble.phase * 64)}%`,
                          width: `calc(clamp(52px, min(14cqw, 16cqh), 104px) * ${bubble.size.toFixed(2)})`,
                          animationDuration: `${round.riseSeconds}s`,
                          animationDelay: `${(-bubble.phase * round.riseSeconds).toFixed(2)}s`
                        })
                        .attrs({ type: "button", "aria-label": fill(s.bubble, { color: s.colorNames[bubble.color] }) })
                        .disabled(model.solved || model.finished)
                        .on("click", BubblePopMessage.TappedBubble({ bubble: bubble.id }))
                        .children(
                          h.span
                            .key(`face-${model.missed === bubble.id ? model.oops : 0}`)
                            .class("block size-full", model.missed === bubble.id && "motion-safe:animate-swirl")
                            .children(BubbleArt(h, ShadeInks[bubble.color]))
                        )
                    )
                )
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: [0, 1, 2].map((index) =>
                h.span
                  .key(String(index))
                  .class("block size-14 motion-safe:animate-bounce narrow:size-11")
                  .style({ animationDelay: `${index * 0.15}s` })
                  .children(BubbleArt(h, ink))
              ),
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: BubblePopMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: BubblePopMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const bubble = model.solved
      ? Bubble(h, {
          key: "solved",
          tone: "bg-mint",
          icon: "sticker",
          children: [model.bumped ? `${s.solved} ${s.levelUp}` : s.solved]
        })
      : model.missed !== null
        ? Bubble(h, { key: `oops-${model.oops}`, tone: "bg-blush", icon: "eye", children: [s.oops] })
        : Bubble(h, { key: `ask-${model.seed}`, tone: "bg-butter", icon: "bubblePop", children: [askText] })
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

export const BubblePopPage = BubblePopPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
