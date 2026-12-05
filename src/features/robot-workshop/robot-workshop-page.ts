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
import { KidShapeArt } from "../../components/game-kit/kid-shape.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { BasicInks } from "../../constants/basic-colors.ts"
import { Preferences } from "../../domain/preferences.ts"
import { isRobotDone, makeRobotPlan, partChoices, partFits, slotAt } from "../../engine/robot-workshop.ts"
import type { RobotPart, RobotPlan } from "../../engine/robot-workshop.ts"
import type { RobotSlot } from "../../constants/robot-workshop.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { nextSeed } from "../../engine/random.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { button, titleFit } from "../../styles/ui.ts"
import { RobotArt } from "./components/robot-art.ts"

const Game = "robot-workshop" as const
const config = AppConfig.robotWorkshop
const ladder = config.ladder

const RobotWorkshopMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedPart: { choice: Schema.Number },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
type RobotWorkshopMessage = typeof RobotWorkshopMessage.Type

export const RobotWorkshopEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const RobotWorkshopModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  placed: Schema.Number,
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.Number),
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
type RobotWorkshopModel = typeof RobotWorkshopModel.Type

const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(RobotWorkshopMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = { placed: 0, mistakes: 0, oops: 0, missed: null, solved: false } as const

const strings = (text: Text) => text.strings.games[Game]

const placedParts = (plan: RobotPlan, placed: number): Partial<Record<RobotSlot, RobotPart>> =>
  Object.fromEntries(plan.slots.slice(0, placed).map((slot) => [slot, plan.parts[slot]]))

export const RobotWorkshopPageNoDeps = Html.component({
  name: "RobotWorkshopPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: RobotWorkshopModel,
  message: RobotWorkshopMessage,
  events: RobotWorkshopEvents,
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
    }).run(rollSeed(RobotWorkshopMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(RobotWorkshopEvents.RequestedBack()),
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
    PickedPart: ($, { choice }) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const plan = makeRobotPlan(level, $.model.seed)
      const slot = slotAt(plan, $.model.placed)
      const part = slot === null ? undefined : partChoices(plan, slot, $.model.seed)[choice]
      if (slot === null || part === undefined) {
        return $.model
      }
      const sound = $.props.preferences.sound
      if (!partFits(plan, slot, part)) {
        const step = $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: choice })
        return step.run(...cueIf(sound, "blip"))
      }
      const placed = $.model.placed + 1
      if (!isRobotDone(plan, placed)) {
        const step = $.evolve({ placed, missed: null })
        return step.run(...cueIf(sound, "pop"))
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        placed,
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
    const plan = makeRobotPlan(level, model.seed)
    const slot = slotAt(plan, model.placed)
    const choices = slot === null ? [] : partChoices(plan, slot, model.seed)
    const shapeName = (part: RobotPart): string =>
      plan.colors
        ? fill(s.colorShape, { color: s.colorNames[part.color], shape: s.shapes[part.shape] })
        : s.shapes[part.shape]
    const lastSlot = model.placed > 0 ? plan.slots[model.placed - 1] : undefined
    const lastPart = lastSlot === undefined ? undefined : plan.parts[lastSlot]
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
        toggle: RobotWorkshopMessage.ToggledAge(),
        pick: (band) => RobotWorkshopMessage.PickedAge({ band })
      })
    ]
    const planLabel = fill(s.planLabel, {
      parts: plan.slots.map((part) => `${s.slots[part]}: ${shapeName(plan.parts[part])}`).join(", ")
    })
    const tray = h.div
      .key(`tray-${slot ?? "done"}`)
      .class("flex flex-wrap justify-center gap-[clamp(6px,1.6cqw,14px)] w-full")
      .attrs({ role: "group", "aria-label": slot === null ? s.parts : fill(s.pickFor, { slot: s.slots[slot] }) })
      .children(
        choices.map((part, choice) =>
          h.button
            .key(`${choice}-${part.shape}-${part.color}-${model.missed === choice ? model.oops : 0}`)
            .class(
              button("plain"),
              "justify-center size-[clamp(58px,min(13cqw,17cqh),104px)] min-h-0 p-1.5",
              model.missed === choice && "motion-safe:animate-swirl bg-blush"
            )
            .attrs({ type: "button", "aria-label": shapeName(part) })
            .disabled(model.solved || model.finished)
            .on("click", RobotWorkshopMessage.PickedPart({ choice }))
            .children(
              h.svg
                .class("size-full overflow-visible")
                .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
                .children(
                  KidShapeArt(h, { shape: part.shape, fill: BasicInks[part.color], x: 50, y: 50, size: 78, line: 5 })
                )
            )
        )
      )
    const stage = loading
      ? []
      : [
          h.div
            .key(`workshop-${model.seed}`)
            .class("flex flex-col items-center justify-between gap-[2cqh] size-full py-[1cqh]")
            .children(
              h.div.class("flex items-center justify-center gap-[3cqw] w-full min-h-0 flex-1").children(
                h.div
                  .key("plan")
                  .class(
                    "flex flex-col items-center gap-1 w-[min(28cqw,32cqh)] p-2 border-3 border-ink rounded-3xl shadow-hard-3 -rotate-2 bg-[#2F6FD0] text-white"
                  )
                  .attrs({ role: "img", "aria-label": planLabel })
                  .children(
                    h.span.class("font-display text-[clamp(0.9rem,2.4cqh,1.2rem)] leading-none").children(s.plan),
                    h.div.class("w-full aspect-[200/240]").children(
                      RobotArt(h, {
                        parts: plan.parts,
                        slots: plan.slots,
                        next: null,
                        mode: plan.colors ? "plan" : "plainPlan",
                        happy: false
                      })
                    )
                  ),
                h.div
                  .key("bench")
                  .class(
                    "w-[min(44cqw,46cqh)] aspect-[200/240] p-2 border-3 border-ink rounded-5xl bg-card shadow-hard-5",
                    model.solved && "motion-safe:animate-bounce"
                  )
                  .attrs({ role: "img", "aria-label": s.yourRobot })
                  .children(
                    RobotArt(h, {
                      parts: placedParts(plan, model.placed),
                      slots: plan.slots,
                      next: slot,
                      mode: "build",
                      happy: model.solved
                    })
                  )
              ),
              tray
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: [
                h.span
                  .key("robot")
                  .class("block w-24 aspect-[200/240] motion-safe:animate-bounce narrow:w-18")
                  .children(
                    RobotArt(h, { parts: plan.parts, slots: plan.slots, next: null, mode: "build", happy: true })
                  )
              ],
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: RobotWorkshopMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: RobotWorkshopMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const bubble = model.solved
      ? Bubble(h, { key: "solved", tone: "bg-mint", icon: "sticker", children: [model.bumped ? s.levelUp : s.solved] })
      : model.missed !== null
        ? Bubble(h, {
            key: `oops-${model.oops}`,
            tone: "bg-blush",
            icon: "eye",
            children: [plan.colors ? s.oopsColor : s.oops]
          })
        : lastPart !== undefined && lastSlot !== undefined
          ? Bubble(h, {
              key: `placed-${model.placed}`,
              tone: "bg-mint",
              icon: "robot",
              children: [fill(s.placed, { part: shapeName(lastPart) })]
            })
          : Bubble(h, {
              key: "tip",
              tone: "bg-butter",
              icon: "robot",
              children: [slot === null ? s.intro : fill(s.tip, { slot: s.slots[slot] })]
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

export const RobotWorkshopPage = RobotWorkshopPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
