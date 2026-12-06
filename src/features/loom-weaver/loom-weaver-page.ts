import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Layer, Schema } from "effect"
import { GameProgressLayer, markLevel, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import { AppConfig } from "../../config.ts"
import { LoomLevels, LoomPoolColors, LoomThreads, LoomWood } from "../../constants/loom-weaver.ts"
import { Preferences } from "../../domain/preferences.ts"
import { ui } from "../../styles/ui.ts"
import {
  finishRound,
  newLevelSession,
  pickAge,
  sessionBand,
  sessionLevel,
  startSession
} from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { firstOpen, generateLoomRound, isWoven, missingSlots, shownColor } from "../../engine/loom-weaver.ts"
import type { LoomRound } from "../../engine/loom-weaver.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { LoomChimes } from "../../services/loom-weaver-chimes.ts"
import { PlayRail, RailButton, RailDivider, RailLayout, stageArea } from "../../components/game-kit/rail-layout.ts"
import { BrainBar, crayonName, IntroChip } from "../../components/game-kit/brain-bar.ts"
import { inkOf, LoomBoard, weave } from "./components/loom-board.ts"
import { animate } from "../../components/game-kit/motion.ts"
import { ThreadTray } from "./components/thread-tray.ts"
import { LoomWeaverEvents, LoomWeaverMessage, LoomWeaverModel } from "./loom-weaver-message.ts"
import type { LoomWeaverMessage as Message } from "./loom-weaver-message.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed, seededRandom } from "../../engine/random.ts"
import { SoundRailButton, requestSound } from "../../components/game-kit/sound-toggle.ts"
import { BigButton } from "../../components/game-kit/play-controls.ts"
import { memoLast } from "../../engine/memo.ts"

const Game = "loom-weaver" as const
const Config = AppConfig.loomWeaver
const ladder = Config.ladder

const ChimeNote = Schema.Struct({ frequency: Schema.Number, delay: Schema.Number })

class PlayLoomNotes extends Command.Service<PlayLoomNotes>()("loom/PlayLoomNotes", {
  args: { notes: Schema.Array(ChimeNote) }
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const chimes = yield* LoomChimes
      return ({ notes }) => chimes.marimba(notes)
    })
  )
}

class BuzzLoom extends Command.Service<BuzzLoom>()("loom/BuzzLoom", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const chimes = yield* LoomChimes
      return () => chimes.buzz
    })
  )
}

const roundFor = memoLast((level: number, seed: number): LoomRound =>
  generateLoomRound(LoomLevels[level - 1] ?? LoomLevels[0], LoomPoolColors, seededRandom(seed))
)

const noteOf = (color: string): number => LoomThreads.find((thread) => thread.id === color)?.note ?? 440

const gapSeconds = Config.noteGapMs / 1000

const melody = (colors: ReadonlyArray<string | null>, start = 0) =>
  colors.flatMap((color, index) =>
    color === null ? [] : [{ frequency: noteOf(color), delay: (start + index) * gapSeconds }]
  )

const freshRound = (level: number, seed: number) => {
  const round = roundFor(level, seed)
  const placed = round.answer.map(() => null)
  return {
    seed,
    placed,
    active: firstOpen(round, placed),
    mistakes: 0,
    hint: false,
    woven: false,
    lastPlaced: null,
    nope: null,
    nopes: 0
  }
}

const freshTapestry = (level: number, seed: number) => ({
  roundIndex: 0,
  finished: false,
  tapestry: [],
  plays: 0,
  nextLevel: null,
  ...freshRound(level, seed)
})

type Model = LoomWeaverModel

const visible = (round: LoomRound, placed: ReadonlyArray<string | null>): Array<string | null> =>
  round.answer.map((_, slot) => shownColor(round, placed, slot))

const TapestryView = (h: Html.H<Message>, rows: ReadonlyArray<ReadonlyArray<string>>, plays: number, text: Text) => {
  const strings = text.strings.games[Game]
  return h.div.class("relative flex-1 min-h-0 w-full grid place-items-center @container-size").children(
    h.div
      .class(
        "relative flex flex-col gap-1.5 p-[clamp(10px,2.4cqmin,22px)] border-[6px] rounded-5xl shadow-hard-6 outline-3 outline-ink compact:border-4"
      )
      .style({
        width: "min(calc(100cqw - 16px), 620px, calc((100cqh - 24px) * 1.25))",
        background: LoomWood.cloth,
        borderColor: LoomWood.frame
      })
      .onMount(animate("billow"))
      .attrs({ role: "img", "aria-label": strings.finished })
      .children(
        rows.map((row, index) =>
          h.div
            .key(`band-${index}-${plays}`)
            .class("flex gap-0.5 h-[clamp(26px,9cqh,64px)] rounded-lg overflow-hidden border-2 border-ink")
            .onMount(animate("ripple", plays > 0 ? index * 4 * Config.noteGapMs : index * 140))
            .children(
              row.map((color, cell) =>
                h.span
                  .key(`band-${index}-${cell}`)
                  .class("flex-1")
                  .style({ background: inkOf(color), backgroundImage: weave })
              )
            )
        )
      )
  )
}

const Finished = (h: Html.H<Message>, model: Model, text: Text) => {
  const strings = text.strings.games[Game]
  return h.div.class("flex flex-col min-h-0 flex-1 gap-3").children(
    TapestryView(h, model.tapestry, model.plays, text),
    h.div
      .key("finished-card")
      .class(`flex flex-col items-center gap-3 px-4 py-3 ${ui.panel} compact:gap-2 compact:py-2.5`)
      .onMount(animate("rise", 200))
      .attr("role", "status")
      .children(
        h.p
          .class(
            "m-0 flex items-center gap-2 font-display text-[1.7rem] leading-tight text-center compact:text-[1.3rem]"
          )
          .children(Icon(h, "sparkle", "size-8 text-sun"), strings.finished, Icon(h, "sparkle", "size-8 text-sun")),
        h.div.class("flex flex-wrap justify-center gap-3 compact:gap-2").children(
          BigButton(h, {
            icon: "loom",
            label: strings.again,
            message: LoomWeaverMessage.ClickedAgain(),
            tone: "primary"
          }),
          BigButton(h, { icon: "check", label: strings.done, message: LoomWeaverMessage.ClickedDone(), tone: "done" })
        )
      )
  )
}

const WovenCard = (h: Html.H<Message>, text: Text) => {
  const strings = text.strings.games[Game]
  return h.div
    .key("woven-card")
    .class(
      "self-center order-first flex flex-col items-center justify-center gap-3 px-4 py-4 border-3 border-ink rounded-4xl bg-butter shadow-hard tall:order-none tall:self-auto tall:flex-row tall:flex-wrap tall:gap-x-5 tall:gap-y-2 tall:py-2.5 compact:py-2"
    )
    .onMount(animate("rise"))
    .attr("role", "status")
    .children(
      h.p
        .class("m-0 flex items-center gap-2 font-display text-[1.6rem] leading-tight compact:text-[1.3rem]")
        .children(Icon(h, "sparkle", "size-7 text-pink"), strings.woven),
      h.button
        .class(
          "inline-flex items-center gap-2 min-h-16 px-6 border-3 border-ink rounded-3xl bg-sky text-white font-display text-[1.4rem] shadow-hard outline-4 outline-offset-3 outline-sun transition-transform duration-120 active:translate-0.5 active:shadow-press motion-reduce:transition-none compact:min-h-14 compact:text-[1.2rem]"
        )
        .attrs({ type: "button" })
        .on("click", LoomWeaverMessage.ClickedNext())
        .children(strings.next, Icon(h, "play", "size-7"))
    )
}

const Playing = (h: Html.H<Message>, model: Model, level: number, round: LoomRound, text: Text) => {
  const strings = text.strings.games[Game]
  const autoHint = level <= Config.showHintUpTo && model.mistakes > 0
  const hint = (model.hint || autoHint) && model.active !== null ? (round.answer[model.active] ?? null) : null
  return h.div.class("flex flex-col min-h-0 flex-1 gap-3 compact:gap-2").children(
    IntroChip(
      h,
      round.kind === "translate" ? "eye" : round.kind === "matrix" ? "grid" : "loom",
      round.kind === "translate" ? strings.reference : strings.intro
    ),
    h.div.class("flex-1 min-h-0 flex gap-3 tall:flex-col tall:gap-2").children(
      LoomBoard(h, {
        round,
        placed: model.placed,
        active: model.active,
        woven: model.woven,
        plays: model.plays,
        lastPlaced: model.lastPlaced,
        nopes: model.nopes,
        gap: Config.noteGapMs,
        onSlot: (slot) => LoomWeaverMessage.PickedSlot({ slot }),
        label: strings.board,
        referenceLabel: strings.reference,
        yoursLabel: strings.yours,
        slotLabel: (slot, color) =>
          color === null
            ? fill(strings.slot, { number: slot + 1 })
            : fill(strings.slotFilled, { number: slot + 1, color: crayonName(text, color) })
      }),
      model.woven
        ? WovenCard(h, text)
        : ThreadTray(h, {
            palette: round.palette,
            hint,
            nope: model.nope,
            nopes: model.nopes,
            onPick: (color) => LoomWeaverMessage.PickedThread({ color }),
            label: strings.threads,
            colorName: (color) => crayonName(text, color)
          })
    ),
    h.p
      .class("sr-only")
      .attr("role", "status")
      .children(model.nope === null ? "" : strings.nope)
  )
}

export const LoomWeaverPageNoDeps = Html.component({
  name: "LoomWeaverPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: LoomWeaverModel,
  message: LoomWeaverMessage,
  events: LoomWeaverEvents,
  queries: {
    progress: {
      query: ListGameProgress,
      args: () => ({ game: Game }),
      onChange: () => LoomWeaverMessage.LoadedProgress()
    }
  },
  restore: (model) => ({ ...model, lastPlaced: null, nope: null, nopes: 0, plays: 0 })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      ...freshTapestry(sessionLevel(newLevelSession, [], ladder), 0)
    }).run(rollSeed(LoomWeaverMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) =>
      $.evolve(freshRound(sessionLevel($.model, savedMarks($.queries.progress), ladder), seed)),
    LoadedProgress: ($) => {
      if ($.model.level !== null) {
        return $.model
      }
      const session = startSession($.model, savedMarks($.queries.progress), ladder)
      return $.evolve({ ...session, ...freshRound(session.level, $.model.seed) })
    },
    ClickedDone: ($) => $.emit(LoomWeaverEvents.RequestedBack()),
    PickedThread: ($, { color }) => {
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const round = roundFor(level, $.model.seed)
      const slot = $.model.active
      const sound = $.props.preferences.sound
      if ($.model.woven || $.model.finished || slot === null) {
        return $.model
      }
      if (round.answer[slot] !== color) {
        const step = $.evolve({ mistakes: (count) => count + 1, nope: color, nopes: (count) => count + 1 })
        return sound ? step.run(BuzzLoom.make()) : step
      }
      const placed = $.model.placed.map((value, index) => (index === slot ? color : value))
      const done = isWoven(round, placed)
      if (!done) {
        const step = $.evolve({
          placed,
          active: firstOpen(round, placed, slot),
          lastPlaced: slot,
          hint: false,
          nope: null,
          nopes: 0
        })
        return sound ? step.run(PlayLoomNotes.make({ notes: melody([color]) })) : step
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const reference = round.kind === "translate" ? round.reference : []
      const tune = [...melody(reference), ...melody(visible(round, placed), reference.length)]
      const step = $.evolve({
        placed,
        active: null,
        woven: true,
        hint: false,
        nope: null,
        nopes: 0,
        lastPlaced: null,
        plays: (plays) => plays + 1,
        band: played.session.band,
        wins: played.session.wins,
        struggles: played.session.struggles,
        nextLevel: played.session.level,
        tapestry: (rows) => [...rows, round.answer]
      }).run(markLevel(Game, level), ...markLevelUp(Game, played))
      return sound ? step.run(PlayLoomNotes.make({ notes: tune })) : step
    },
    PickedSlot: ($, { slot }) => {
      const round = roundFor(sessionLevel($.model, savedMarks($.queries.progress), ladder), $.model.seed)
      const color = shownColor(round, $.model.placed, slot)
      if (color !== null) {
        return $.props.preferences.sound ? $.run(PlayLoomNotes.make({ notes: melody([color]) })) : $.model
      }
      return $.model.woven || !missingSlots(round).includes(slot) ? $.model : $.evolve({ active: slot, nope: null })
    },
    ClickedListen: ($) => {
      const round = roundFor(sessionLevel($.model, savedMarks($.queries.progress), ladder), $.model.seed)
      const reference = round.kind === "translate" ? round.reference : []
      const tune = $.model.finished
        ? melody($.model.tapestry.flatMap((row) => row.slice(0, 4)))
        : [...melody(reference), ...melody(visible(round, $.model.placed), reference.length)]
      const step = $.evolve({ plays: (plays) => plays + 1, lastPlaced: null })
      return $.props.preferences.sound ? step.run(PlayLoomNotes.make({ notes: tune })) : step
    },
    ClickedHint: ($) => {
      if ($.model.woven || $.model.hint) {
        return $.model
      }
      const step = $.evolve({
        hint: true,
        mistakes: (count) => count + Config.hintCost
      })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedFresh: ($) => {
      const level = sessionLevel($.model, savedMarks($.queries.progress), ladder)
      const step = $.evolve({ level, ...freshRound(level, nextSeed($.model.seed)) })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedNext: ($) => {
      const level = $.model.nextLevel ?? sessionLevel($.model, savedMarks($.queries.progress), ladder)
      if ($.model.roundIndex + 1 >= Config.roundsPerTapestry) {
        const step = $.evolve({ level, nextLevel: null, finished: true, plays: 0, lastPlaced: null })
        const cheered = step.run(...cueIf($.props.preferences.sound, "fanfare"))
        return cheered.run(Celebrate.make({}))
      }
      const step = $.evolve({
        level,
        nextLevel: null,
        roundIndex: (index) => index + 1,
        ...freshRound(level, nextSeed($.model.seed))
      })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedAgain: ($) => {
      const level = sessionLevel($.model, savedMarks($.queries.progress), ladder)
      const step = $.evolve({ level, ...freshTapestry(level, nextSeed($.model.seed)) })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      const step = $.evolve({ ...session, ...freshTapestry(session.level, nextSeed($.model.seed)) })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ToggledSound: requestSound(LoomWeaverEvents.RequestedPreferences)
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games[Game]
    const saved = savedMarks(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const round = roundFor(level, model.seed)
    const sound = h.props.preferences.sound
    const beads = Array.from({ length: Config.roundsPerTapestry }, (_, index) => {
      const row = model.tapestry[index]
      return row === undefined ? null : inkOf(row[0] ?? "")
    })
    return RailLayout(h).children(
      h.div.class("[grid-area:head] min-w-0").children(
        GameHeader(h, {
          text,
          title: text.strings.apps[Game].name,
          speak: { text: text.strings.games[Game].intro, preferences: h.props.preferences }
        })
      ),
      h.div.class(stageArea, "flex flex-col gap-3 compact:gap-2").children(
        BrainBar(h, {
          band: sessionBand(model, saved, ladder),
          ageLabel: strings.age,
          bandLabel: (band) => fill(strings.ageBand, { band }),
          onAge: (band) => LoomWeaverMessage.PickedAge({ band }),
          beads,
          current: model.finished ? -1 : model.roundIndex,
          beadsLabel: fill(strings.round, {
            done: Math.min(model.tapestry.length, Config.roundsPerTapestry),
            total: Config.roundsPerTapestry
          }),
          level,
          levelLabel: fill(strings.level, { level })
        }),
        model.finished ? Finished(h, model, text) : Playing(h, model, level, round, text)
      ),
      PlayRail(h).children(
        RailButton(h, {
          icon: "music",
          label: strings.play,
          message: LoomWeaverMessage.ClickedListen()
        }),
        RailButton(h, {
          icon: "bulb",
          label: strings.hint,
          message: LoomWeaverMessage.ClickedHint(),
          disabled: model.finished || model.woven,
          pressed: model.hint
        }),
        RailButton(h, {
          icon: "shuffle",
          label: strings.fresh,
          message: LoomWeaverMessage.ClickedFresh(),
          disabled: model.finished || model.woven
        }),
        RailDivider(h),
        SoundRailButton(h, { sound, text, toggled: LoomWeaverMessage.ToggledSound })
      )
    )
  }
})

export const LoomWeaverPage = LoomWeaverPageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      PlayCue.layer,
      GameProgressLayer,
      Layer.mergeAll(PlayLoomNotes.layer, BuzzLoom.layer).pipe(Layer.provide(LoomChimes.layerWebAudio))
    )
  )
)
