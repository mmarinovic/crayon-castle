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
import { extraTaps, isFlowing, makePipeRound, traceFlow, turnOf } from "../../engine/paint-pipes.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { nextSeed } from "../../engine/random.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"
import { BucketArt, PaintTapArt, PipeArt } from "./components/pipe-art.ts"

const Game = "paint-pipes" as const
const config = AppConfig.paintPipes
const ladder = config.ladder

export const PaintPipesMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  TappedPipe: { cell: Schema.Number },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
type PaintPipesMessage = typeof PaintPipesMessage.Type

export const PaintPipesEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const PaintPipesModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  dealt: Schema.NullOr(Schema.Number),
  taps: Schema.Array(Schema.Number),
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
type PaintPipesModel = typeof PaintPipesModel.Type

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(PaintPipesMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = { taps: [], solved: false, dealt: null } as const

const strings = (text: Text) => text.strings.games[Game]

export const PaintPipesPageNoDeps = Html.component({
  name: "PaintPipesPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: PaintPipesModel,
  message: PaintPipesMessage,
  events: PaintPipesEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, bumped: false })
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
    }).run(rollSeed(PaintPipesMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(PaintPipesEvents.RequestedBack()),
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
    TappedPipe: ($, { cell }) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const round = makePipeRound(sessionLevel($.model, saved, ladder), $.model.seed)
      const sound = $.props.preferences.sound
      const taps = [...$.model.taps, cell]
      if (!isFlowing(round, taps)) {
        return $.evolve({ taps }).run(...cueIf(sound, "pop"))
      }
      const mistakes = Math.floor(extraTaps(round, taps) / config.spareTaps)
      const played = finishRound($.model, saved, judgeRound(mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        ...played.session,
        dealt: sessionLevel($.model, saved, ladder),
        taps,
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
    const round = makePipeRound(dealt, model.seed)
    const flow = traceFlow(round, model.taps)
    const paintAt = (cell: number): string | null => {
      const line = flow.cells.findIndex((cells) => cells.includes(cell))
      const color = round.lines[line]?.color
      return color === undefined ? null : BasicInks[color]
    }
    const tip = round.lines.length > 1 ? s.tipTwo : s.tip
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
        toggle: PaintPipesMessage.ToggledAge(),
        pick: (band) => PaintPipesMessage.PickedAge({ band })
      })
    ]
    const span = round.columns + 1.6
    const place = (row: number, column: number) => ({
      "--row": String(row),
      "--column": String(column),
      "--flip": String(round.rows + 1 - row)
    })
    const placed =
      "[grid-row:var(--row)] [grid-column:var(--column)] tall:[grid-row:var(--column)] tall:[grid-column:var(--flip)]"
    const tiles = round.tiles.map((tile, cell) => {
      const row = Math.floor(cell / round.columns)
      const column = cell % round.columns
      return h.button
        .key(`pipe-${cell}`)
        .class(
          "grid place-items-center min-w-0 min-h-0 p-0 overflow-hidden border-2 border-ink/25 rounded-lg bg-card transition-transform duration-150 active:scale-95 motion-reduce:transition-none",
          placed
        )
        .style(place(row + 1, column + 2))
        .attrs({ type: "button", "aria-label": fill(s.pipe, { row: row + 1, column: column + 1 }) })
        .disabled(model.solved || model.finished)
        .on("click", PaintPipesMessage.TappedPipe({ cell }))
        .children(
          h.span.class("block size-full tall:rotate-90").children(
            h.span
              .class("block size-full transition-transform duration-200 ease-out motion-reduce:transition-none")
              .style({ transform: `rotate(${turnOf(round, model.taps, cell) * 90}deg)` })
              .children(PipeArt(h, { kind: tile.kind, paint: paintAt(cell) }))
          )
        )
    })
    const ends = round.lines.flatMap((line, index) => {
      const ink = BasicInks[line.color]
      const name = s.colorNames[line.color]
      const full = flow.connected[index] === true
      return [
        h.span
          .key(`tap-${index}`)
          .class("block min-w-0 min-h-0 tall:rotate-90", placed)
          .style(place(line.from + 1, 1))
          .attrs({ role: "img", "aria-label": fill(s.tap, { color: name }) })
          .children(PaintTapArt(h, ink)),
        h.span
          .key(`bucket-${index}`)
          .class("block min-w-0 min-h-0", placed, full && "motion-safe:animate-bounce")
          .style(place(line.to + 1, round.columns + 2))
          .attrs({ role: "img", "aria-label": fill(s.bucket, { color: name }) })
          .children(
            h.span
              .key("side")
              .class("block size-full tall:hidden")
              .children(BucketArt(h, ink, full, "side")),
            h.span
              .key("top")
              .class("hidden size-full tall:block")
              .children(BucketArt(h, ink, full, "top"))
          )
      ]
    })
    const stage = loading
      ? []
      : [
          h.div
            .key(`pipes-${model.seed}`)
            .class(
              "grid gap-[3px] p-[clamp(6px,1.5cqh,14px)] border-3 border-ink rounded-4xl bg-leaf shadow-hard-5 [grid-template-columns:var(--across)] [grid-template-rows:var(--down)] [aspect-ratio:var(--wide)] w-(--wide-width) tall:[grid-template-columns:var(--down)] tall:[grid-template-rows:var(--across)] tall:[aspect-ratio:var(--tall)] tall:w-(--tall-width)"
            )
            .style({
              "--across": `0.8fr repeat(${round.columns}, minmax(0, 1fr)) 0.8fr`,
              "--down": `repeat(${round.rows}, minmax(0, 1fr))`,
              "--wide": `${span} / ${round.rows}`,
              "--tall": `${round.rows} / ${span}`,
              "--wide-width": `min(96cqw, ${(92 * span) / round.rows}cqh)`,
              "--tall-width": `min(96cqw, ${(92 * round.rows) / span}cqh)`
            })
            .attrs({ role: "group", "aria-label": s.board })
            .children([...ends, ...tiles]),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: round.lines.map((line, index) =>
                h.span
                  .key(String(index))
                  .class("block size-16 motion-safe:animate-bounce narrow:size-12")
                  .children(BucketArt(h, BasicInks[line.color], true, "top"))
              ),
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: PaintPipesMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: PaintPipesMessage.ClickedBack(),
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
      : Bubble(h, { key: `tip-${round.lines.length}`, tone: "bg-butter", icon: "pipe", children: [tip] })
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

export const PaintPipesPage = PaintPipesPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
