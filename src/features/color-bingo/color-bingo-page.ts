import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Celebrate } from "../../commands/celebrate.ts"
import { GameProgressLayer, markLevel, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import { Bubble, PanelButton } from "../../components/game-kit/brain-kit.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { AppConfig } from "../../config.ts"
import { ShadeInks } from "../../constants/named-shades.ts"
import { Preferences } from "../../domain/preferences.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { calledColor, cellFits, makeBingoCard, winningLine } from "../../engine/color-bingo.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import type { LevelSession } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { nextSeed } from "../../engine/random.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"

const Game = "color-bingo" as const
const config = AppConfig.colorBingo
const ladder = config.ladder

export const ColorBingoMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  TappedCell: { cell: Schema.Number },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
type ColorBingoMessage = typeof ColorBingoMessage.Type

export const ColorBingoEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const ColorBingoModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  dealt: Schema.NullOr(Schema.Number),
  marked: Schema.Array(Schema.Number),
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.Number),
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
type ColorBingoModel = typeof ColorBingoModel.Type

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(ColorBingoMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = { marked: [], mistakes: 0, oops: 0, missed: null, solved: false, dealt: null } as const

const strings = (text: Text) => text.strings.games[Game]

const callText = (text: Text, level: number, seed: number, marked: ReadonlyArray<number>): string => {
  const s = strings(text)
  return fill(s.call, { color: s.colorNames[calledColor(makeBingoCard(level, seed), marked, seed)] })
}

const speakCall = (
  preferences: Preferences,
  session: LevelSession,
  saved: ReadonlyArray<ProgressMark>,
  seed: number,
  marked: ReadonlyArray<number>
) =>
  preferences.voice
    ? [
        SpeakWords.make({
          words: callText(textFor(preferences.language), sessionLevel(session, saved, ladder), seed, marked),
          language: preferences.language,
          delay: Duration.millis(config.speakDelayMs)
        })
      ]
    : []

export const ColorBingoPageNoDeps = Html.component({
  name: "ColorBingoPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: ColorBingoModel,
  message: ColorBingoMessage,
  events: ColorBingoEvents,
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
    }).run(rollSeed(ColorBingoMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => {
      const step = $.evolve({ ...freshRound, seed })
      return AsyncResult.isSuccess($.queries.progress)
        ? step.run(...speakCall($.props.preferences, $.model, savedMarks($.queries.progress), seed, []))
        : step
    },
    ClickedBack: ($) => $.emit(ColorBingoEvents.RequestedBack()),
    ToggledAge: ($) => $.evolve({ ageOpen: !$.model.ageOpen }),
    PickedAge: ($, { band }) => {
      const saved = savedMarks($.queries.progress)
      const session = pickAge(band, saved, ladder)
      const seed = nextSeed($.model.seed)
      return $.evolve({
        ...freshRound,
        ...session,
        seed,
        round: 0,
        finished: false,
        ageOpen: false,
        bumped: true
      }).run(
        markLevel(Game, session.level),
        ...cueIf($.props.preferences.sound, "pop"),
        ...speakCall($.props.preferences, session, saved, seed, [])
      )
    },
    TappedCell: ($, { cell }) => {
      if ($.model.solved || $.model.finished || $.model.marked.includes(cell)) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const card = makeBingoCard(sessionLevel($.model, saved, ladder), $.model.seed)
      const sound = $.props.preferences.sound
      if (!cellFits(card, $.model.marked, $.model.seed, cell)) {
        const step = $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: cell })
        return step.run(...cueIf(sound, "blip"))
      }
      const marked = [...$.model.marked, cell]
      if (winningLine(card, marked) === null) {
        const step = $.evolve({ marked, missed: null })
        return step.run(...cueIf(sound, "pop"), ...speakCall($.props.preferences, $.model, saved, $.model.seed, marked))
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        ...played.session,
        dealt: sessionLevel($.model, saved, ladder),
        marked,
        missed: null,
        solved: true,
        round: next,
        finished,
        bumped: up
      }).run(...markLevelUp(Game, played), ...cueIf(sound, "fanfare"))
      return finished ? step.run(Celebrate.make({})) : step.run(WaitBeforeNextRound.make({ round: next }))
    },
    CompletedWaitBeforeNextRound: ($, { round }) => {
      if (round !== $.model.round || $.model.finished || !$.model.solved) {
        return $.model
      }
      const seed = nextSeed($.model.seed)
      return $.evolve({ ...freshRound, seed, bumped: false }).run(
        ...speakCall($.props.preferences, $.model, savedMarks($.queries.progress), seed, [])
      )
    },
    ClickedAgain: ($) => {
      const seed = nextSeed($.model.seed)
      return $.evolve({ ...freshRound, seed, round: 0, finished: false, bumped: false }).run(
        ...speakCall($.props.preferences, $.model, savedMarks($.queries.progress), seed, [])
      )
    }
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = strings(text)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const dealt = model.dealt ?? level
    const card = makeBingoCard(dealt, model.seed)
    const line = winningLine(card, model.marked) ?? []
    const called = calledColor(card, model.marked, model.seed)
    const call = fill(s.call, { color: s.colorNames[called] })
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: call, preferences: h.props.preferences }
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
        toggle: ColorBingoMessage.ToggledAge(),
        pick: (band) => ColorBingoMessage.PickedAge({ band })
      })
    ]
    const caller = h.div
      .key(`caller-${model.seed}-${model.marked.length}`)
      .class(
        "flex flex-col items-center gap-3 px-4 py-4 border-3 border-ink rounded-4xl bg-card shadow-hard-3 motion-safe:animate-swirl tall:flex-row tall:px-3 tall:py-2 tall:rounded-full"
      )
      .attrs({ role: "img", "aria-label": `${s.called}: ${s.colorNames[called]}` })
      .children(
        card.swatch &&
          h.span
            .key("swatch")
            .class(
              "block size-[clamp(40px,12cqh,104px)] border-3 border-ink rounded-full shadow-hard-2 tall:size-[clamp(40px,9cqh,64px)]"
            )
            .style({ background: ShadeInks[called] }),
        h.span
          .key("word")
          .class(
            "font-display text-[clamp(1.3rem,4.5cqh,2.6rem)] leading-none tall:pr-2 tall:text-[clamp(1.3rem,4.5cqh,2rem)]"
          )
          .children(s.colorNames[called])
      )
    const cellButton = (color: (typeof card.cells)[number], cell: number) => {
      const marked = model.marked.includes(cell)
      const won = line.includes(cell)
      return h.button
        .key(`${cell}-${model.missed === cell ? model.oops : 0}`)
        .class(
          "relative grid place-items-center aspect-square min-w-0 p-0 border-3 border-ink rounded-2xl shadow-hard-2 transition-transform duration-150 active:scale-95 motion-reduce:transition-none",
          model.missed === cell && "motion-safe:animate-swirl",
          won && "outline-4 outline-offset-2 outline-sun motion-safe:animate-bounce"
        )
        .style({
          background: ShadeInks[color],
          animationDelay: won ? `${(line.indexOf(cell) % 4) * 0.12}s` : undefined
        })
        .attrs({
          type: "button",
          "aria-label": marked
            ? fill(s.marked, { color: s.colorNames[color] })
            : fill(s.cell, { color: s.colorNames[color] }),
          "aria-pressed": String(marked)
        })
        .disabled(model.solved || model.finished)
        .on("click", ColorBingoMessage.TappedCell({ cell }))
        .children(
          marked &&
            h.span
              .key("chip")
              .class(
                "grid place-items-center size-[62%] border-3 border-ink rounded-full bg-card shadow-hard-2 motion-safe:animate-swirl"
              )
              .children(Icon(h, "sticker", "size-[60%] text-ink"))
        )
    }
    const stage = loading
      ? []
      : [
          h.div
            .key(`bingo-${model.seed}`)
            .class("flex items-center justify-center gap-[4cqw] size-full py-[1cqh] tall:flex-col tall:gap-[2.5cqh]")
            .children(
              model.solved ? null : caller,
              h.div
                .key("card")
                .class(
                  "grid gap-[clamp(6px,1.6cqh,16px)] p-[clamp(8px,2cqh,20px)] w-[min(72cqw,90cqh)] border-3 border-ink rounded-4xl bg-butter shadow-hard-5",
                  model.solved ? "tall:w-[min(92cqw,84cqh)]" : "tall:w-[min(92cqw,70cqh)]"
                )
                .style({ gridTemplateColumns: `repeat(${card.size}, minmax(0, 1fr))` })
                .attrs({ role: "group", "aria-label": s.card })
                .children(card.cells.map(cellButton))
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: line.slice(0, 3).map((cell) =>
                h.span
                  .key(String(cell))
                  .class("block size-14 border-3 border-ink rounded-2xl motion-safe:animate-bounce narrow:size-11")
                  .style({ background: ShadeInks[card.cells[cell] ?? "red"] })
              ),
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: ColorBingoMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: ColorBingoMessage.ClickedBack(),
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
        : Bubble(h, {
            key: `call-${model.seed}-${model.marked.length}`,
            tone: "bg-butter",
            icon: "bingo",
            children: [call]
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

export const ColorBingoPage = ColorBingoPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
