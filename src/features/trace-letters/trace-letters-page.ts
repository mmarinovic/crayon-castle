import { Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Layer, Schema } from "effect"
import { GameProgressLayer, MarkGameProgress } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import type { Cue } from "../../commands/play-cue.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import { AppConfig } from "../../config.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { TraceColors, TraceDigits } from "../../constants/trace-letters.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  glyphStrokes,
  isStrokeDone,
  nextGlyph,
  traceLettersFor,
  traceMove,
  traceSetFor
} from "../../engine/trace-letters.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { button, ui } from "../../styles/ui.ts"
import { TraceBoard } from "./components/trace-board.ts"
import { TraceLettersEvents, TraceLettersMessage, TracePoint } from "./trace-letters-message.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { itemMark, doneItems } from "../../domain/progress.ts"
import { SoundSquareButton, requestSound } from "../../components/game-kit/sound-toggle.ts"
import { SquareButton } from "../../components/game-kit/play-controls.ts"

const TraceLettersModel = Schema.Struct({
  glyph: Schema.NullOr(Schema.String),
  stroke: Schema.Number,
  progress: Schema.Number,
  pressing: Schema.Boolean,
  last: Schema.NullOr(TracePoint),
  traced: Schema.Array(Schema.String)
})
type TraceLettersModel = typeof TraceLettersModel.Type

const settings = AppConfig.traceLetters
const fresh = { stroke: 0, progress: 0, pressing: false, last: null } as const

interface Traced {
  readonly fields: Partial<TraceLettersModel>
  readonly cue: Cue | null
}

const trace = (model: TraceLettersModel, point: TracePoint, from: TracePoint | null): Traced => {
  const strokes = model.glyph === null ? [] : glyphStrokes(model.glyph)
  const current = strokes[model.stroke]
  if (model.glyph === null || current === undefined) {
    return { fields: { last: point }, cue: null }
  }
  const progress = traceMove(current, model.progress, from, point, settings)
  if (!isStrokeDone(current, progress, settings.finishSlack)) {
    return { fields: { progress, last: point }, cue: null }
  }
  const stroke = model.stroke + 1
  const finished = stroke >= strokes.length
  const traced = finished && !model.traced.includes(model.glyph) ? [...model.traced, model.glyph] : model.traced
  return {
    fields: { stroke, progress: 0, last: point, pressing: !finished && model.pressing, traced },
    cue: finished ? "fanfare" : "pop"
  }
}

const rail = `[grid-area:rail] self-center flex flex-col items-stretch gap-3 w-[200px] p-3 ${ui.tray} tall:w-auto tall:self-stretch tall:flex-row tall:flex-wrap tall:items-center tall:justify-center tall:gap-2 tall:p-2.5`
const tile =
  "relative grid place-items-center w-full aspect-square border-3 border-ink rounded-3xl font-display text-[2.4rem] leading-none shadow-hard-3 transition-transform duration-120 hover:-translate-y-0.5 active:translate-[3px] active:shadow-press motion-reduce:transition-none narrow:text-[2rem]"

const StrokeDots = (h: Html.H<TraceLettersMessage>, total: number, done: number, text: Text) =>
  h.div
    .key("strokes")
    .class("flex justify-center gap-1.5 tall:flex-none")
    .attrs({
      role: "img",
      "aria-label": fill(text.strings.games["trace-letters"].strokes, { done, total })
    })
    .children(
      Array.from({ length: total }, (_, index) =>
        h.span
          .key(`stroke-${index}`)
          .class(
            "size-5 border-3 border-ink rounded-full transition-colors duration-200 motion-reduce:transition-none",
            index < done ? "" : index === done ? "bg-sun" : "bg-snow"
          )
          .style(index < done ? { background: TraceColors.strokes[index % TraceColors.strokes.length] } : {})
      )
    )

const Finished = (h: Html.H<TraceLettersMessage>, glyph: string, text: Text) => {
  const strings = text.strings.games["trace-letters"]
  return [
    h.p
      .key("traced")
      .class("m-0 text-center font-display text-[1.6rem] leading-tight text-balance tall:basis-full tall:text-[1.4rem]")
      .attr("role", "status")
      .children(fill(strings.traced, { glyph })),
    h.button
      .key("next")
      .class(button("primary", "gap-2"), "justify-center min-h-14 text-[1.2rem]")
      .attr("type", "button")
      .on("click", TraceLettersMessage.ClickedNext())
      .children(h.span.class("inline-flex motion-safe:animate-bounce").children(Icon(h, "sparkle")), strings.next),
    h.button
      .key("again")
      .class(button("plain", "gap-2"), "justify-center min-h-14 text-[1.1rem]")
      .attr("type", "button")
      .on("click", TraceLettersMessage.ClickedAgain())
      .children(Icon(h, "undo"), strings.again),
    h.button
      .key("all")
      .class(button("plain", "gap-2"), "justify-center min-h-14 text-[1.1rem]")
      .attr("type", "button")
      .on("click", TraceLettersMessage.ClickedAllLetters())
      .children(Icon(h, "grid"), strings.all)
  ]
}

const Header = (h: Html.H<TraceLettersMessage>, text: Text, preferences: Preferences) => {
  return GameHeader(h, {
    text,
    title: text.strings.apps["trace-letters"].name,
    speak: { text: text.strings.games["trace-letters"].intro, preferences }
  })
}

const Playing = (
  h: Html.H<TraceLettersMessage>,
  model: TraceLettersModel,
  glyph: string,
  sound: boolean,
  text: Text,
  preferences: Preferences
) => {
  const strings = text.strings.games["trace-letters"]
  const strokes = glyphStrokes(glyph)
  const finished = model.stroke >= strokes.length
  return h.section
    .attr("data-playing", "")
    .class(
      "h-[calc(100dvh-var(--bar-space))] mx-auto max-w-[calc(100dvh-var(--bar-space)+156px)] tall:max-w-none grid gap-3 gap-x-5 pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pl-(--gutter-left) pr-(--gutter-right) [grid-template-areas:'head_head'_'stage_rail'] grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_minmax(0,1fr)] tall:[grid-template-areas:'head'_'stage'_'rail'] tall:grid-cols-[minmax(0,1fr)] tall:grid-rows-[auto_minmax(0,1fr)_auto]"
    )
    .children(
      h.div.class("[grid-area:head] min-w-0").children(Header(h, text, preferences)),
      h.div.class("[grid-area:stage] min-h-0 min-w-0").children(
        TraceBoard(h, {
          strokes,
          stroke: model.stroke,
          progress: model.progress,
          pressing: model.pressing,
          label: finished ? fill(strings.traced, { glyph }) : fill(strings.board, { glyph })
        })
      ),
      h.nav.class(rail).children(
        ...(finished
          ? Finished(h, glyph, text)
          : [
              h.span
                .key(`glyph-${glyph}`)
                .class(
                  "self-center grid place-items-center size-24 border-3 border-ink rounded-4xl bg-sun font-display text-[3.4rem] leading-none shadow-hard-3 motion-safe:animate-swirl tall:size-14 tall:text-[2rem] tall:rounded-2xl"
                )
                .attr("aria-hidden", "true")
                .children(glyph),
              StrokeDots(h, strokes.length, model.stroke, text),
              h.div
                .key("actions")
                .class("flex justify-center gap-2 tall:flex-none")
                .children(
                  SquareButton(h, "undo", text.strings.ui.startOver, TraceLettersMessage.ClickedAgain()),
                  SquareButton(h, "grid", strings.all, TraceLettersMessage.ClickedAllLetters()),
                  SoundSquareButton(h, { sound, text, toggled: TraceLettersMessage.ToggledSound })
                )
            ])
      )
    )
}

const Tiles = (
  h: Html.H<TraceLettersMessage>,
  title: string,
  glyphs: ReadonlyArray<string>,
  traced: ReadonlyArray<string>,
  text: Text
) =>
  h.section.class("flex flex-col gap-2.5").children(
    h.h2.class("m-0 font-display text-[1.3rem] text-muted").children(title),
    h.ul
      .class(
        "m-0 p-0 list-none grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-3 narrow:grid-cols-[repeat(auto-fill,minmax(64px,1fr))] narrow:gap-2.5"
      )
      .children(
        glyphs.map((glyph) => {
          const done = traced.includes(glyph)
          return h.li.key(glyph).children(
            h.button
              .class(tile, done ? "bg-mint" : "bg-card")
              .attrs({ type: "button", "aria-label": fill(text.strings.games["trace-letters"].pick, { glyph }) })
              .on("click", TraceLettersMessage.PickedGlyph({ glyph }))
              .children(
                glyph,
                done &&
                  h.span
                    .class(
                      "absolute -top-2 -right-2 grid place-items-center size-7 border-2 border-ink rounded-full bg-sun"
                    )
                    .attr("aria-hidden", "true")
                    .children(Icon(h, "check", "size-4"))
              )
          )
        })
      )
  )

const Picker = (h: Html.H<TraceLettersMessage>, model: TraceLettersModel, text: Text, preferences: Preferences) => {
  const strings = text.strings.games["trace-letters"]
  return h.main
    .class(
      "min-h-dvh flex flex-col gap-5 max-w-[1100px] mx-auto pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-[calc(env(safe-area-inset-bottom,0px)+32px)] pl-(--gutter-left) pr-(--gutter-right)"
    )
    .children(
      Header(h, text, preferences),
      h.p
        .class(
          "m-0 self-start inline-flex items-center gap-2 px-3.5 py-2 border-2 border-ink rounded-full bg-butter text-[0.98rem]"
        )
        .children(Icon(h, "letter", "size-5 flex-none"), strings.intro),
      Tiles(h, strings.letters, traceLettersFor(text.language), model.traced, text),
      Tiles(h, strings.numbers, TraceDigits, model.traced, text)
    )
}

export const TraceLettersPageNoDeps = Html.component({
  name: "TraceLettersPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: TraceLettersModel,
  message: TraceLettersMessage,
  events: TraceLettersEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: "trace-letters" as const }) } },
  restore: (model) => ({ ...model, pressing: false, last: null })
}).make({
  init: () => ({ glyph: null, ...fresh, traced: [] }),
  update: {
    PickedGlyph: ($, { glyph }) => {
      const step = $.evolve({ glyph, ...fresh })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedAllLetters: ($) => $.evolve({ glyph: null, ...fresh }),
    PressedBoard: ($, point) => {
      const traced = trace({ ...$.model, pressing: true }, point, null)
      const step = $.evolve({ pressing: true, ...traced.fields })
      const sounded = step.run(...cueIf($.props.preferences.sound, traced.cue))
      return traced.cue === "fanfare"
        ? sounded
            .run(Celebrate.make({}))
            .run(MarkGameProgress.make({ game: "trace-letters", mark: itemMark($.model.glyph ?? "") }))
        : sounded
    },
    MovedPointer: ($, point) => {
      if (!$.model.pressing) {
        return $.model
      }
      const traced = trace($.model, point, $.model.last)
      const step = $.evolve(traced.fields)
      const sounded = step.run(...cueIf($.props.preferences.sound, traced.cue))
      return traced.cue === "fanfare"
        ? sounded
            .run(Celebrate.make({}))
            .run(MarkGameProgress.make({ game: "trace-letters", mark: itemMark($.model.glyph ?? "") }))
        : sounded
    },
    ReleasedBoard: ($) => $.evolve({ pressing: false, last: null }),
    ClickedNext: ($) => {
      const set = traceSetFor($.props.preferences.language)
      const glyph = $.model.glyph === null ? (set[0] ?? "A") : nextGlyph(set, $.model.glyph)
      const step = $.evolve({ glyph, ...fresh })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedAgain: ($) => $.evolve(fresh),
    ToggledSound: requestSound(TraceLettersEvents.RequestedPreferences)
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    return model.glyph === null
      ? Picker(
          h,
          {
            ...model,
            traced: [
              ...model.traced,
              ...doneItems(savedMarks(h.queries.progress)).filter((glyph) => !model.traced.includes(glyph))
            ]
          },
          text,
          h.props.preferences
        )
      : Playing(h, model, model.glyph, h.props.preferences.sound, text, h.props.preferences)
  }
})

export const TraceLettersPage = TraceLettersPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
