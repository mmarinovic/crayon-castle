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
import { BasicInks } from "../../constants/basic-colors.ts"
import { Preferences } from "../../domain/preferences.ts"
import { caughtFor, fishFits, isCatchDone, makeFishRound } from "../../engine/fish-pond.ts"
import type { FishWant } from "../../engine/fish-pond.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, plural, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { nextSeed } from "../../engine/random.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit, ui } from "../../styles/ui.ts"
import { FishArt } from "./components/fish-art.ts"
import { PondTrims } from "../../constants/fish-pond.ts"

const Game = "fish-pond" as const
const config = AppConfig.fishPond
const ladder = config.ladder

export const FishPondMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  TappedFish: { fish: Schema.Number },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
type FishPondMessage = typeof FishPondMessage.Type

export const FishPondEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const FishPondModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  dealt: Schema.NullOr(Schema.Number),
  round: Schema.Number,
  caught: Schema.Array(Schema.Number),
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.Number),
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
type FishPondModel = typeof FishPondModel.Type

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(FishPondMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = { caught: [], mistakes: 0, oops: 0, missed: null, solved: false, dealt: null } as const

const strings = (text: Text) => text.strings.games[Game]

export const FishPondPageNoDeps = Html.component({
  name: "FishPondPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: FishPondModel,
  message: FishPondMessage,
  events: FishPondEvents,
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
    }).run(rollSeed(FishPondMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(FishPondEvents.RequestedBack()),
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
    TappedFish: ($, { fish }) => {
      if ($.model.solved || $.model.finished || $.model.caught.includes(fish)) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const round = makeFishRound(sessionLevel($.model, saved, ladder), $.model.seed)
      const sound = $.props.preferences.sound
      if (!fishFits(round, $.model.caught, fish)) {
        const step = $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: fish })
        return step.run(...cueIf(sound, "blip"))
      }
      const caught = [...$.model.caught, fish]
      if (!isCatchDone(round, caught)) {
        const step = $.evolve({ caught, missed: null })
        return step.run(...cueIf(sound, "pop"))
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        ...played.session,
        dealt: sessionLevel($.model, saved, ladder),
        caught,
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
    const round = makeFishRound(model.dealt ?? level, model.seed)
    const wantText = (want: FishWant): string =>
      want.color === null
        ? plural(text, s.anyFish, want.count)
        : plural(text, s.colorFish, want.count, { color: s.colorNames[want.color] })
    const askText = fill(s.ask, { fish: round.wants.map(wantText).join(s.and) })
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
        toggle: FishPondMessage.ToggledAge(),
        pick: (band) => FishPondMessage.PickedAge({ band })
      })
    ]
    const caughtInks = model.caught.map((id) => {
      const color = round.fish.find((fish) => fish.id === id)?.color
      return color === undefined ? PondTrims.anyFish : BasicInks[color]
    })
    const wantCard = (want: FishWant, index: number) => {
      const got = caughtFor(round, model.caught, want)
      const ink = want.color === null ? PondTrims.anyFish : BasicInks[want.color]
      const slotInk = (slot: number): string => (want.color === null && slot < got ? (caughtInks[slot] ?? ink) : ink)
      return h.div
        .key(`want-${index}`)
        .class(`flex items-center gap-2 px-2.5 py-1.5 ${ui.strip}`)
        .attrs({ role: "img", "aria-label": fill(s.wantLabel, { want: wantText(want), got }) })
        .children(
          round.number
            ? [
                h.span
                  .key("digit")
                  .class("font-display text-[clamp(1.6rem,5cqh,2.4rem)] leading-none")
                  .children(String(want.count)),
                h.span.key("fish").class("block w-[clamp(52px,11cqh,84px)]").children(FishArt(h, ink)),
                h.span
                  .key("got")
                  .class(
                    "grid place-items-center min-w-9 h-9 px-1.5 border-2 border-ink rounded-full bg-butter font-display text-[1.2rem]"
                  )
                  .children(String(got))
              ]
            : Array.from({ length: want.count }, (_, slot) =>
                h.span
                  .key(`slot-${slot}`)
                  .class("block w-[clamp(52px,11cqh,84px)]", slot < got && "motion-safe:animate-swirl")
                  .children(FishArt(h, slotInk(slot), { ghost: slot >= got }))
              )
        )
    }
    const stage = loading
      ? []
      : [
          h.div
            .key(`pond-${model.seed}`)
            .class("flex flex-col items-center gap-[2cqh] size-full py-[1cqh]")
            .children(
              h.div
                .key("wants")
                .class("flex flex-wrap items-center justify-center gap-3")
                .children(round.wants.map(wantCard)),
              h.div
                .key("water")
                .class(
                  "relative flex-1 w-full min-h-0 border-3 border-ink rounded-[40%_44%_38%_42%/30%_32%_34%_30%] bg-[#7FCBF5] shadow-hard-5 overflow-hidden tall:rounded-[34%_38%_32%_36%/18%_20%_22%_18%]"
                )
                .attrs({ role: "group", "aria-label": s.pond })
                .children(
                  round.fish
                    .filter((fish) => !model.caught.includes(fish.id))
                    .map((fish, order) =>
                      h.button
                        .key(`${fish.id}-${model.missed === fish.id ? model.oops : 0}`)
                        .class(
                          "absolute left-(--across) top-(--down) -translate-x-1/2 -translate-y-1/2 w-[clamp(54px,min(22cqw,16cqh),120px)] aspect-[100/64] p-0 border-0 bg-transparent tall:left-(--down-tall) tall:top-(--across-tall)",
                          model.missed === fish.id ? "motion-safe:animate-swirl" : "motion-safe:animate-bounce"
                        )
                        .style({
                          "--across": `${8 + fish.x * 0.84}%`,
                          "--down": `${10 + fish.y * 0.8}%`,
                          "--down-tall": `${14 + fish.y * 0.72}%`,
                          "--across-tall": `${8 + fish.x * 0.84}%`,
                          animationDuration: `${2.4 + (order % 4) * 0.35}s`,
                          animationDelay: `${(order % 5) * -0.4}s`
                        })
                        .attrs({ type: "button", "aria-label": fill(s.fish, { color: s.colorNames[fish.color] }) })
                        .disabled(model.solved || model.finished)
                        .on("click", FishPondMessage.TappedFish({ fish: fish.id }))
                        .children(FishArt(h, BasicInks[fish.color], { flip: fish.flip }))
                    )
                )
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: round.fish
                .slice(0, 3)
                .map((fish) =>
                  h.span
                    .key(String(fish.id))
                    .class("block w-16 motion-safe:animate-bounce narrow:w-12")
                    .children(FishArt(h, BasicInks[fish.color]))
                ),
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: FishPondMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: FishPondMessage.ClickedBack(),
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
        : Bubble(h, { key: `ask-${model.seed}`, tone: "bg-butter", icon: "fish", children: [askText] })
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

export const FishPondPage = FishPondPageNoDeps.pipe(Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer)))
