import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { GameProgressLayer, MarkGameProgress } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import type { Cue } from "../../commands/play-cue.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import type { IconName } from "../../components/icon.ts"
import { AppConfig } from "../../config.ts"
import { DotPuzzleIds, DotPuzzles } from "../../constants/dot-to-dot.ts"
import type { DotPuzzle, DotPuzzleId } from "../../constants/dot-to-dot.ts"
import { Preferences } from "../../domain/preferences.ts"
import { dotAlphabetFor, dotLabel, isComplete, puzzleDots, tapDot } from "../../engine/dot-to-dot.ts"
import type { DotPoint } from "../../engine/dot-to-dot.ts"
import { fill, textFor } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import type { Text } from "../../i18n/text.ts"
import { button, ui } from "../../styles/ui.ts"
import { DotBoard } from "./components/dot-board.ts"
import { PuzzlePicker } from "./components/puzzle-picker.ts"
import {
  BoardPoint,
  DotLabelStyle,
  DotPuzzleId as DotPuzzleIdSchema,
  DotToDotEvents,
  DotToDotMessage
} from "./dot-to-dot-message.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { itemMark, isItemDone } from "../../domain/progress.ts"
import { SoundSquareButton, requestSound } from "../../components/game-kit/sound-toggle.ts"
import { SquareButton } from "../../components/game-kit/play-controls.ts"

const DotToDotModel = Schema.Struct({
  puzzle: Schema.NullOr(DotPuzzleIdSchema),
  easy: Schema.Boolean,
  labels: DotLabelStyle,
  connected: Schema.Number,
  pressing: Schema.Boolean,
  pointer: Schema.NullOr(BoardPoint),
  wrong: Schema.NullOr(Schema.Number),
  wiggles: Schema.Number,
  hinted: Schema.Boolean,
  solved: Schema.Array(DotPuzzleIdSchema)
})
type DotToDotModel = typeof DotToDotModel.Type

const settings = AppConfig.dotToDot

export const WaitBeforeHint = Command.make(
  "WaitBeforeHint",
  { mode: "switch", args: { connected: Schema.Number, delayMs: Schema.Number } },
  ({ connected, delayMs }) =>
    Effect.sleep(Duration.millis(delayMs)).pipe(Effect.as(DotToDotMessage.CompletedWaitBeforeHint({ connected })))
)

const hintTimer = (model: { readonly easy: boolean; readonly puzzle: DotPuzzleId | null }, connected: number) =>
  model.easy || model.puzzle === null ? [] : [WaitBeforeHint.make({ connected, delayMs: settings.hintDelayMs })]

const puzzleOf = (id: DotPuzzleId | null): DotPuzzle | null =>
  id === null ? null : (DotPuzzles.find((puzzle) => puzzle.id === id) ?? null)

const dotsOf = (model: DotToDotModel): ReadonlyArray<DotPoint> => {
  const puzzle = puzzleOf(model.puzzle)
  return puzzle === null ? [] : puzzleDots(puzzle.dots, model.easy, AppConfig.dotToDot.easyDots)
}

interface Reach {
  readonly fields: Partial<DotToDotModel>
  readonly cue: Cue | null
}

const reach = (model: DotToDotModel, point: BoardPoint, pressed: boolean): Reach => {
  const dots = dotsOf(model)
  if (model.puzzle === null || isComplete(dots, model.connected)) {
    return { fields: { pressing: pressed || model.pressing, pointer: point }, cue: null }
  }
  const tap = tapDot(dots, model.connected, point, AppConfig.dotToDot.hitRadius)
  if (tap._tag === "Connected") {
    const connected = model.connected + 1
    const finished = isComplete(dots, connected)
    const solved = finished && !model.solved.includes(model.puzzle) ? [...model.solved, model.puzzle] : model.solved
    return {
      fields: { connected, pressing: !finished, pointer: finished ? null : point, wrong: null, hinted: false, solved },
      cue: finished ? "fanfare" : "blip"
    }
  }
  if (tap._tag === "Wrong" && pressed) {
    return {
      fields: { pressing: true, pointer: point, wrong: tap.index, wiggles: model.wiggles + 1 },
      cue: null
    }
  }
  return { fields: { pressing: true, pointer: point }, cue: null }
}

const hintAfter = (model: DotToDotModel, reached: Reach) => {
  const connected = reached.fields.connected
  if (connected !== undefined) {
    return isComplete(dotsOf(model), connected) ? [] : hintTimer(model, connected)
  }
  return reached.fields.wrong !== undefined && reached.fields.wrong !== null && !model.easy && !model.hinted
    ? [WaitBeforeHint.make({ connected: model.connected, delayMs: settings.hintAfterWrongMs })]
    : []
}

const fresh = { connected: 0, pressing: false, pointer: null, wrong: null, hinted: false } as const

const rail = `[grid-area:rail] self-center flex flex-col items-stretch gap-3 w-[200px] p-3 ${ui.tray} tall:w-auto tall:self-stretch tall:flex-row tall:flex-wrap tall:items-center tall:justify-center tall:gap-2 tall:p-2.5`
const segment = "flex gap-1.5 tall:flex-none"
const toggle =
  "flex-1 inline-flex items-center justify-center gap-1.5 min-h-12 min-w-12 px-2.5 border-3 border-ink rounded-2xl font-display text-[1.1rem] shadow-hard-2 transition-transform duration-120 active:translate-0.5 active:shadow-press motion-reduce:transition-none"

const Toggle = (
  h: Html.H<DotToDotMessage>,
  options: { readonly pressed: boolean; readonly label: string; readonly message: DotToDotMessage },
  content: { readonly icon: IconName } | { readonly text: string }
) =>
  h.button
    .class(toggle, options.pressed ? "bg-sun" : "bg-snow")
    .attrs({
      type: "button",
      "aria-pressed": String(options.pressed),
      "aria-label": options.label,
      title: options.label
    })
    .on("click", options.message)
    .children("icon" in content ? Icon(h, content.icon, "size-7") : content.text)

const Settings = (h: Html.H<DotToDotMessage>, model: DotToDotModel, text: Text) => {
  const strings = text.strings.games["dot-to-dot"]
  return [
    h.div
      .key("labels")
      .class(segment)
      .attr("role", "group")
      .children(
        Toggle(
          h,
          {
            pressed: model.labels === "numbers",
            label: strings.numbers,
            message: DotToDotMessage.PickedLabels({ labels: "numbers" })
          },
          { text: "123" }
        ),
        Toggle(
          h,
          {
            pressed: model.labels === "letters",
            label: strings.letters,
            message: DotToDotMessage.PickedLabels({ labels: "letters" })
          },
          { text: "ABC" }
        )
      ),
    h.div
      .key("easy")
      .class(segment)
      .attr("role", "group")
      .children(
        Toggle(
          h,
          { pressed: model.easy, label: strings.easy, message: DotToDotMessage.ToggledEasy({ easy: true }) },
          { icon: "dotsFew" }
        ),
        Toggle(
          h,
          { pressed: !model.easy, label: strings.hard, message: DotToDotMessage.ToggledEasy({ easy: false }) },
          { icon: "dotsMany" }
        )
      )
  ]
}

const NextBubble = (h: Html.H<DotToDotMessage>, label: string, text: Text) =>
  h.div
    .key("next")
    .class("flex items-center justify-center gap-3 tall:flex-none")
    .attrs({ role: "status", "aria-label": `${text.strings.games["dot-to-dot"].nextDot}: ${label}` })
    .children(
      h.span
        .key(`bubble-${label}`)
        .class(
          "grid place-items-center min-w-20 h-20 px-2 border-3 border-ink rounded-full bg-sun font-display text-[2.4rem] leading-none shadow-hard-3 motion-safe:animate-swirl tall:min-w-14 tall:h-14 tall:text-[1.7rem]"
        )
        .children(label)
    )

const Finished = (h: Html.H<DotToDotMessage>, puzzle: DotPuzzle, text: Text) => {
  const strings = text.strings.games["dot-to-dot"]
  return [
    h.p
      .key("solved")
      .class("m-0 text-center font-display text-[1.6rem] leading-tight text-balance tall:basis-full tall:text-[1.4rem]")
      .attr("role", "status")
      .children(fill(strings.solved, { name: strings.puzzles[puzzle.id] })),
    h.button
      .key("next")
      .class(button("primary", "gap-2"), "justify-center min-h-14 text-[1.2rem]")
      .attr("type", "button")
      .on("click", DotToDotMessage.ClickedNext())
      .children(h.span.class("inline-flex motion-safe:animate-bounce").children(Icon(h, "sparkle")), strings.next),
    h.button
      .key("again")
      .class(button("plain", "gap-2"), "justify-center min-h-14 text-[1.1rem]")
      .attr("type", "button")
      .on("click", DotToDotMessage.ClickedAgain())
      .children(Icon(h, "undo"), strings.again),
    h.button
      .key("all")
      .class(button("plain", "gap-2"), "justify-center min-h-14 text-[1.1rem]")
      .attr("type", "button")
      .on("click", DotToDotMessage.ClickedAllPuzzles())
      .children(Icon(h, "grid"), strings.all)
  ]
}

const Playing = (
  h: Html.H<DotToDotMessage>,
  model: DotToDotModel,
  puzzle: DotPuzzle,
  sound: boolean,
  text: Text,
  preferences: Preferences
) => {
  const strings = text.strings.games["dot-to-dot"]
  const dots = dotsOf(model)
  const alphabet = dotAlphabetFor(text.language)
  const complete = isComplete(dots, model.connected)
  const nextLabel = dotLabel(model.connected, model.labels, alphabet)
  return h.section
    .attr("data-playing", "")
    .class(
      "h-[calc(100dvh-var(--bar-space))] mx-auto max-w-[calc(100dvh-var(--bar-space)+156px)] tall:max-w-none grid gap-3 pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pl-(--gutter-left) pr-(--gutter-right) [grid-template-areas:'head_head'_'stage_rail'] grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_minmax(0,1fr)] gap-x-5 tall:[grid-template-areas:'head'_'stage'_'rail'] tall:grid-cols-[minmax(0,1fr)] tall:grid-rows-[auto_minmax(0,1fr)_auto]"
    )
    .children(
      h.div.class("[grid-area:head] min-w-0").children(
        GameHeader(h, {
          text,
          title: text.strings.apps["dot-to-dot"].name,
          speak: { text: text.strings.games["dot-to-dot"].intro, preferences }
        })
      ),
      h.div.class("[grid-area:stage] min-h-0 min-w-0").children(
        DotBoard(h, {
          puzzle,
          dots,
          connected: model.connected,
          labels: model.labels,
          alphabet,
          pressing: model.pressing,
          pointer: model.pointer,
          wrong: model.wrong,
          wiggles: model.wiggles,
          hint: model.easy || model.hinted || model.connected === 0,
          label: complete
            ? fill(strings.solved, { name: strings.puzzles[puzzle.id] })
            : fill(strings.board, { label: nextLabel })
        })
      ),
      h.nav.class(rail).children(
        ...(complete
          ? Finished(h, puzzle, text)
          : [
              NextBubble(h, nextLabel, text),
              ...Settings(h, model, text),
              h.div
                .key("actions")
                .class("flex justify-center gap-2 tall:flex-none")
                .children(
                  SquareButton(h, "undo", text.strings.ui.startOver, DotToDotMessage.ClickedAgain()),
                  SquareButton(h, "grid", strings.all, DotToDotMessage.ClickedAllPuzzles()),
                  SoundSquareButton(h, { sound, text, toggled: DotToDotMessage.ToggledSound })
                )
            ])
      )
    )
}

const Picker = (h: Html.H<DotToDotMessage>, model: DotToDotModel, text: Text, preferences: Preferences) => {
  const strings = text.strings.games["dot-to-dot"]
  return h.main
    .class(
      "min-h-dvh flex flex-col gap-4 max-w-[1100px] mx-auto pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-[calc(env(safe-area-inset-bottom,0px)+32px)] pl-(--gutter-left) pr-(--gutter-right)"
    )
    .children(
      GameHeader(h, {
        text,
        title: text.strings.apps["dot-to-dot"].name,
        speak: { text: text.strings.games["dot-to-dot"].intro, preferences }
      }),
      h.div
        .class("flex flex-wrap items-center gap-3")
        .children(
          h.p
            .class(
              "m-0 mr-auto inline-flex items-center gap-2 px-3.5 py-2 border-2 border-ink rounded-full bg-butter text-[0.98rem]"
            )
            .children(Icon(h, "sparkle", "size-5 flex-none"), text.strings.games["dot-to-dot"].intro),
          h.div.class("flex flex-wrap gap-2.5").children(...Settings(h, model, text))
        ),
      PuzzlePicker(h, { easy: model.easy, solved: model.solved }, text),
      h.p.class("sr-only").children(strings.choose)
    )
}

export const DotToDotPageNoDeps = Html.component({
  name: "DotToDotPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: DotToDotModel,
  message: DotToDotMessage,
  events: DotToDotEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: "dot-to-dot" as const }) } },
  restore: (model) => ({ ...model, pressing: false, pointer: null, wrong: null, hinted: true })
}).make({
  init: () => ({
    puzzle: null,
    easy: false,
    labels: "numbers",
    connected: 0,
    pressing: false,
    pointer: null,
    wrong: null,
    wiggles: 0,
    hinted: false,
    solved: []
  }),
  update: {
    PickedPuzzle: ($, { id }) => {
      const step = $.evolve({ puzzle: id, ...fresh })
      return step.run(...cueIf($.props.preferences.sound, "pop"), ...hintTimer({ ...$.model, puzzle: id }, 0))
    },
    ClickedAllPuzzles: ($) => $.evolve({ puzzle: null, ...fresh }),
    ToggledEasy: ($, { easy }) => $.evolve({ easy, ...fresh }).run(...hintTimer({ ...$.model, easy }, 0)),
    PickedLabels: ($, { labels }) => $.evolve({ labels }),
    PressedBoard: ($, point) => {
      const reached = reach($.model, point, true)
      const step = $.evolve(reached.fields)
      const sounded = step.run(...cueIf($.props.preferences.sound, reached.cue), ...hintAfter($.model, reached))
      return reached.cue === "fanfare"
        ? sounded
            .run(Celebrate.make({}))
            .run(MarkGameProgress.make({ game: "dot-to-dot", mark: itemMark($.model.puzzle ?? "") }))
        : sounded
    },
    MovedPointer: ($, point) => {
      if (!$.model.pressing) {
        return $.model
      }
      const reached = reach($.model, point, false)
      const step = $.evolve(reached.fields)
      const sounded = step.run(...cueIf($.props.preferences.sound, reached.cue), ...hintAfter($.model, reached))
      return reached.cue === "fanfare"
        ? sounded
            .run(Celebrate.make({}))
            .run(MarkGameProgress.make({ game: "dot-to-dot", mark: itemMark($.model.puzzle ?? "") }))
        : sounded
    },
    ReleasedBoard: ($) => $.evolve({ pressing: false, pointer: null }),
    ClickedNext: ($) => {
      const index = $.model.puzzle === null ? -1 : DotPuzzleIds.indexOf($.model.puzzle)
      const puzzle = DotPuzzleIds[(index + 1) % DotPuzzleIds.length] ?? DotPuzzleIds[0]
      const step = $.evolve({ puzzle, ...fresh })
      return step.run(...cueIf($.props.preferences.sound, "pop"), ...hintTimer({ ...$.model, puzzle }, 0))
    },
    ClickedAgain: ($) => $.evolve(fresh).run(...hintTimer($.model, 0)),
    CompletedWaitBeforeHint: ($, { connected }) =>
      $.model.puzzle === null || $.model.connected !== connected || isComplete(dotsOf($.model), connected)
        ? $.model
        : $.evolve({ hinted: true }),
    ToggledSound: requestSound(DotToDotEvents.RequestedPreferences)
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const puzzle = puzzleOf(model.puzzle)
    const saved = savedMarks(h.queries.progress)
    const solved = DotPuzzleIds.filter((id) => model.solved.includes(id) || isItemDone(saved, id))
    return puzzle === null
      ? Picker(h, { ...model, solved }, text, h.props.preferences)
      : Playing(h, model, puzzle, h.props.preferences.sound, text, h.props.preferences)
  }
})

export const DotToDotPage = DotToDotPageNoDeps.pipe(Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer)))
