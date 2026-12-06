import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { GameProgressLayer, markLevel } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import type { Cue } from "../../commands/play-cue.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AppConfig } from "../../config.ts"
import { InkLevels } from "../../constants/ink-press.ts"
import type { InkPlate } from "../../constants/ink-press.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  BedTransforms,
  fewestMoves,
  hintPlate,
  isPlateHome,
  isWaiting,
  mixedInks,
  placeOnBed,
  pressedPlates,
  printScore,
  rasterize,
  releasePlate,
  roundTransform,
  snapPoint,
  startSlots,
  targetPrint,
  transformPlates
} from "../../engine/ink-press.ts"
import type { BedRules, PlateSlot, Pose } from "../../engine/ink-press.ts"
import { memoLast } from "../../engine/memo.ts"
import { finishRound, newLevelSession, pickAge, startSession } from "../../engine/level-session.ts"
import { judgeEffort } from "../../engine/staircase.ts"
import { textFor } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { PlayRail, RailButton, RailDivider, RailLayout, stageArea } from "../../components/game-kit/rail-layout.ts"
import { LightAndInk } from "../../components/game-kit/light-kit.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { SoundRailButton, requestSound } from "../../components/game-kit/sound-toggle.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { BigButton } from "../../components/game-kit/play-controls.ts"
import { clamp } from "../../engine/geometry.ts"
import { InkTopBar } from "./components/ink-top-bar.ts"
import { PressTable } from "./components/press-table.ts"
import { InkPressEvents, InkPressMessage, InkPressModel } from "./ink-press-message.ts"
import type { Playing } from "./ink-press-message.ts"

const Game = "ink-press" as const
const Levels = InkLevels.length
const ladder = AppConfig.inkPress.ladder
const { grid, samples, matchScore } = AppConfig.inkPress
const bed: BedRules = AppConfig.inkPress

const WaitForRoller = Command.make("WaitForRoller", { mode: "switch" }, () =>
  Effect.sleep(Duration.millis(AppConfig.inkPress.pullDelayMs)).pipe(Effect.as(InkPressMessage.CompletedRoll()))
)

const fresh = {
  slots: null,
  drag: null,
  moves: 0,
  hints: 0,
  tries: 0,
  hint: null,
  phase: "play",
  found: [],
  fresh: null
} as const

interface Round {
  readonly plates: ReadonlyArray<InkPlate>
  readonly guides: boolean
}

const roundAt = memoLast((levelIndex: number, roundIndex: number): Round => {
  const level = InkLevels[clamp(levelIndex, 0, Levels - 1)] ?? InkLevels[0]
  const transform = roundTransform(levelIndex, roundIndex, BedTransforms) ?? BedTransforms[0]
  return level === undefined || transform === undefined
    ? { plates: [], guides: true }
    : { plates: transformPlates(level.plates, grid, transform), guides: level.guides }
})

const roundOf = (playing: Playing): Round => roundAt(playing.level - 1, playing.round)

const firstSlots = memoLast(startSlots)

const printOf = (plates: ReadonlyArray<InkPlate>, slots: ReadonlyArray<PlateSlot>) =>
  rasterize(pressedPlates(plates, slots), grid, samples)

const targetOf = memoLast((plates: ReadonlyArray<InkPlate>) => rasterize(targetPrint(plates), grid, samples))

const isMatched = memoLast(
  (plates: ReadonlyArray<InkPlate>, slots: ReadonlyArray<PlateSlot>): boolean =>
    printScore(printOf(plates, slots), targetOf(plates)) >= matchScore
)

const resolve = (model: InkPressModel, saved: ReadonlyArray<ProgressMark>) => {
  const session = startSession(model, saved, ladder)
  const playing = model.playing ?? { level: session.level, round: 0 }
  const round = roundOf(playing)
  return { session, playing, round, slots: model.slots ?? firstSlots(round.plates) }
}

const guided = (model: InkPressModel, round: Round): boolean => round.guides || model.tries > 0

const shownPoses = (model: InkPressModel, round: Round, slots: ReadonlyArray<PlateSlot>): ReadonlyArray<Pose | null> =>
  slots.map((slot, index) => {
    const drag = model.drag
    const plate = round.plates[index]
    if (drag === null || !drag.moved || drag.index !== index || plate === undefined) {
      return slot.onBed ? { x: slot.x, y: slot.y, turn: slot.turn } : null
    }
    const snapped = snapPoint(plate, drag.x, drag.y, guided(model, round), bed)
    return snapped === null ? { x: drag.x, y: drag.y, turn: slot.turn } : { ...snapped, turn: slot.turn }
  })

interface Change {
  readonly found: ReadonlyArray<number>
  readonly fresh: number | null
  readonly cue: Exclude<Cue, "fanfare">
}

const changeOf = (model: InkPressModel, round: Round, slots: ReadonlyArray<PlateSlot>): Change => {
  const masks = mixedInks(printOf(round.plates, slots))
  const added = masks.filter((mask) => !model.found.includes(mask))
  const newest = added.at(-1) ?? null
  const ready = isMatched(round.plates, slots)
  return {
    found: [...model.found, ...added],
    fresh: newest ?? model.fresh,
    cue: newest !== null || ready ? "pop" : "blip"
  }
}

const placedAt = (model: InkPressModel, round: Round, plate: InkPlate, slot: PlateSlot): PlateSlot =>
  placeOnBed(plate, slot, guided(model, round), grid)

export const InkPressPageNoDeps = Html.component({
  name: "InkPressPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: InkPressModel,
  message: InkPressMessage,
  events: InkPressEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, drag: null, phase: model.phase === "rolling" ? ("play" as const) : model.phase })
}).make({
  init: () => ({ ...newLevelSession, playing: null, ...fresh }),
  update: {
    PressedPlate: ($, { index, x, y }) => {
      const { session, playing, round, slots } = resolve($.model, savedMarks($.queries.progress))
      return $.model.phase !== "play" || round.plates[index]?.fixed === true
        ? $.model
        : $.evolve({ ...session, playing, slots, drag: { index, x, y, moved: false } })
    },
    DraggedPlate: ($, { x, y }) =>
      $.model.drag === null ? $.model : $.evolve({ drag: { index: $.model.drag.index, x, y, moved: true } }),
    ReleasedPlate: ($, { x, y, moved }) => {
      const drag = $.model.drag
      const { round, slots } = resolve($.model, savedMarks($.queries.progress))
      const plate = drag === null ? undefined : round.plates[drag.index]
      const slot = drag === null ? undefined : slots[drag.index]
      if (drag === null || plate === undefined || slot === undefined || $.model.phase !== "play") {
        return $.evolve({ drag: null })
      }
      const next = releasePlate(plate, slot, { x, y, moved }, guided($.model, round), bed)
      const updated = slots.map((item, at) => (at === drag.index ? next : item))
      const change = changeOf($.model, round, updated)
      const step = $.evolve({
        slots: updated,
        drag: null,
        moves: (moves) => moves + 1,
        hint: (hint) => (hint === drag.index && isPlateHome(plate, next) ? null : hint),
        found: change.found,
        fresh: change.fresh
      })
      return step.run(...cueIf($.props.preferences.sound, change.cue))
    },
    PickedRackPlate: ($, { index }) => {
      const { session, playing, round, slots } = resolve($.model, savedMarks($.queries.progress))
      const plate = round.plates[index]
      const slot = slots[index]
      if (plate === undefined || slot === undefined || slot.onBed || $.model.phase !== "play") {
        return $.model
      }
      const updated = slots.map((item, at) => (at === index ? placedAt($.model, round, plate, item) : item))
      const change = changeOf($.model, round, updated)
      const step = $.evolve({
        ...session,
        playing,
        slots: updated,
        moves: (moves) => moves + 1,
        found: change.found,
        fresh: change.fresh
      })
      return step.run(...cueIf($.props.preferences.sound, change.cue))
    },
    ClickedPrint: ($) => {
      if ($.model.phase !== "play") {
        return $.model
      }
      const { session, playing, slots } = resolve($.model, savedMarks($.queries.progress))
      const step = $.evolve({ ...session, playing, slots, drag: null, phase: "rolling" }).run(WaitForRoller.make({}))
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    CompletedRoll: ($) => {
      if ($.model.phase !== "rolling") {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const { round, slots } = resolve($.model, saved)
      if (!isMatched(round.plates, slots)) {
        const step = $.evolve({ phase: "play", tries: (tries) => tries + 1 })
        return step.run(...cueIf($.props.preferences.sound, "pop"))
      }
      const played = finishRound(
        $.model,
        saved,
        judgeEffort(
          { taps: $.model.moves, fewest: fewestMoves(round.plates), hints: $.model.hints + $.model.tries },
          AppConfig.inkPress.effort
        ),
        ladder
      )
      const step = $.evolve({ ...played.session, phase: "printed", hint: null })
        .run(Celebrate.make({}))
        .run(markLevel(Game, played.session.level))
      return step.run(...cueIf($.props.preferences.sound, "fanfare"))
    },
    ClickedHint: ($) => {
      const { session, playing, round, slots } = resolve($.model, savedMarks($.queries.progress))
      const hint = hintPlate(round.plates, slots)
      const step = $.evolve({ ...session, playing, slots, hint, hints: (hints) => hints + (hint === null ? 0 : 1) })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedRestart: ($) => {
      const { session, playing } = resolve($.model, savedMarks($.queries.progress))
      const step = $.evolve({ ...session, playing, slots: null, drag: null, hint: null, phase: "play", fresh: null })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedNext: ($) => {
      const { session, playing } = resolve($.model, savedMarks($.queries.progress))
      const step = $.evolve({ ...session, playing: { level: session.level, round: playing.round + 1 }, ...fresh })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedAgain: ($) => {
      const { session, playing } = resolve($.model, savedMarks($.queries.progress))
      const step = $.evolve({ ...session, playing, ...fresh })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    PickedAge: ($, { band }) => {
      const saved = savedMarks($.queries.progress)
      const { playing } = resolve($.model, saved)
      const session = pickAge(band, saved, ladder)
      const step = $.evolve({
        ...session,
        playing: { level: session.level, round: playing.round + 1 },
        ...fresh
      })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ToggledSound: requestSound(InkPressEvents.RequestedPreferences)
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games[Game]
    const sound = h.props.preferences.sound
    const ready = model.level !== null || !AsyncResult.isInitial(h.queries.progress)
    const { session, playing, round, slots } = resolve(model, savedMarks(h.queries.progress))
    const matched = isMatched(round.plates, slots)
    const printed = model.phase === "printed"
    const movable = round.plates.flatMap((plate, index) => (plate.fixed === true ? [] : [index]))
    const guides = guided(model, round) ? movable : model.hint !== null ? [model.hint] : []
    const dragging = model.drag?.moved === true ? model.drag.index : null
    const anyOnBed = movable.some((index) => slots[index]?.onBed === true)
    return RailLayout(h).children(
      h.div.class("[grid-area:head] min-w-0").children(
        GameHeader(h, {
          text,
          title: text.strings.apps[Game].name,
          speak: { text: text.strings.games[Game].intro, preferences: h.props.preferences }
        })
      ),
      h.div.class(stageArea, "flex flex-col gap-3 compact:gap-2").children(
        InkTopBar(h, model, session, { waiting: isWaiting(round.plates, slots), matched }, text),
        ready &&
          PressTable(
            h,
            {
              grid,
              playing,
              plates: round.plates,
              slots,
              shown: shownPoses(model, round, slots),
              dragging,
              guides,
              hint: model.hint,
              printed,
              rolling: model.phase === "rolling",
              matched
            },
            text
          ),
        printed &&
          FinishCard(h, {
            look: "bottom",
            title: strings.won,
            actions: [
              LightAndInk(h, { lightLabel: strings.lightRule, inkLabel: strings.inkRule, focus: "ink" }),
              h.div.class("flex flex-wrap justify-center gap-2.5 w-full").children(
                BigButton(h, {
                  icon: "sparkle",
                  label: strings.next,
                  message: InkPressMessage.ClickedNext(),
                  tone: "primary"
                }),
                BigButton(h, {
                  icon: "undo",
                  label: strings.again,
                  message: InkPressMessage.ClickedAgain(),
                  tone: "done"
                })
              )
            ]
          })
      ),
      PlayRail(h).children(
        RailButton(h, {
          icon: "check",
          label: strings.print,
          message: InkPressMessage.ClickedPrint(),
          disabled: printed || model.phase === "rolling" || !anyOnBed,
          glow: matched && model.phase === "play"
        }),
        RailButton(h, {
          icon: "bulb",
          label: strings.hint,
          message: InkPressMessage.ClickedHint(),
          disabled: printed || matched,
          pressed: model.hint !== null
        }),
        RailButton(h, {
          icon: "undo",
          label: strings.restart,
          message: InkPressMessage.ClickedRestart(),
          disabled: printed || model.slots === null
        }),
        RailDivider(h),
        SoundRailButton(h, { sound, text, toggled: InkPressMessage.ToggledSound })
      )
    )
  }
})

export const InkPressPage = InkPressPageNoDeps.pipe(Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer)))
