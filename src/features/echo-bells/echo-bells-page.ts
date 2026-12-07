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
import { BellColorIds, BellPaints } from "../../constants/echo-bells.ts"
import type { BellColor } from "../../constants/echo-bells.ts"
import { Preferences } from "../../domain/preferences.ts"
import { makeTune, tapFits, tuneDone } from "../../engine/echo-bells.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { nextSeed } from "../../engine/random.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { LoomChimes } from "../../services/loom-weaver-chimes.ts"
import { titleFit } from "../../styles/ui.ts"
import { BellArt } from "./components/bell-art.ts"

const Game = "echo-bells" as const
const config = AppConfig.echoBells
const ladder = config.ladder

const Phase = Schema.Literals(["ready", "listen", "turn", "solved"])

export const EchoBellsMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  ClickedListen: {},
  ClickedBell: { bell: Schema.Number },
  CompletedWaitForNote: { token: Schema.Number },
  CompletedWaitToUnlight: { token: Schema.Number },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
type EchoBellsMessage = typeof EchoBellsMessage.Type

export const EchoBellsEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const EchoBellsModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  dealt: Schema.NullOr(Schema.Number),
  round: Schema.Number,
  phase: Phase,
  token: Schema.Number,
  playing: Schema.Number,
  step: Schema.Number,
  lit: Schema.NullOr(Schema.Number),
  mistakes: Schema.Number,
  oops: Schema.Number,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
type EchoBellsModel = typeof EchoBellsModel.Type

class RingBell extends Command.Service<RingBell>()("echo-bells/RingBell", {
  args: { frequency: Schema.Number }
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const chimes = yield* LoomChimes
      return ({ frequency }) => chimes.marimba([{ frequency, delay: 0 }])
    })
  )
}

class BuzzBells extends Command.Service<BuzzBells>()("echo-bells/BuzzBells", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const chimes = yield* LoomChimes
      return () => chimes.buzz
    })
  )
}

export const WaitForNote = Command.make(
  "WaitForNote",
  { mode: "switch", args: { token: Schema.Number, wait: Schema.String } },
  ({ token, wait }) =>
    Effect.sleep(
      Duration.millis(
        wait === "start" ? config.startDelayMs : wait === "replay" ? config.replayDelayMs : config.noteDelayMs
      )
    ).pipe(Effect.as(EchoBellsMessage.CompletedWaitForNote({ token })))
)

export const WaitToUnlight = Command.make(
  "WaitToUnlight",
  { mode: "switch", args: { token: Schema.Number } },
  ({ token }) =>
    Effect.sleep(Duration.millis(config.litForMs)).pipe(Effect.as(EchoBellsMessage.CompletedWaitToUnlight({ token })))
)

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(EchoBellsMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = { phase: "ready", playing: 0, step: 0, lit: null, mistakes: 0, oops: 0, dealt: null } as const

const strings = (text: Text) => text.strings.games["echo-bells"]

const colorAt = (bell: number): BellColor => BellColorIds[bell] ?? "red"

const frequencyOf = (bell: number): number => BellPaints[colorAt(bell)].note

export const EchoBellsPageNoDeps = Html.component({
  name: "EchoBellsPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: EchoBellsModel,
  message: EchoBellsMessage,
  events: EchoBellsEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, ...freshRound, token: model.token + 1, bumped: false })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      seed: 0,
      round: 0,
      token: 0,
      finished: false,
      ageOpen: false,
      bumped: false,
      ...freshRound
    }).run(rollSeed(EchoBellsMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed, token: $.model.token + 1 }),
    ClickedBack: ($) => $.emit(EchoBellsEvents.RequestedBack()),
    ToggledAge: ($) => $.evolve({ ageOpen: !$.model.ageOpen }),
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      return $.evolve({
        ...freshRound,
        ...session,
        seed: nextSeed($.model.seed),
        round: 0,
        token: $.model.token + 1,
        finished: false,
        ageOpen: false,
        bumped: true
      }).run(markLevel(Game, session.level), ...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedListen: ($) => {
      if ($.model.phase === "listen" || $.model.phase === "solved" || $.model.finished) {
        return $.model
      }
      const level = sessionLevel($.model, savedMarks($.queries.progress), ladder)
      const token = $.model.token + 1
      const replayed = $.model.phase === "turn"
      return $.evolve({
        level,
        token,
        phase: "listen",
        playing: -1,
        step: 0,
        lit: null,
        mistakes: replayed ? $.model.mistakes + 1 : $.model.mistakes
      }).run(WaitForNote.make({ token, wait: "start" }))
    },
    CompletedWaitForNote: ($, { token }) => {
      if (token !== $.model.token || $.model.phase !== "listen") {
        return $.model
      }
      const tune = makeTune(sessionLevel($.model, savedMarks($.queries.progress), ladder), $.model.seed)
      const playing = $.model.playing + 1
      const note = tune.notes[playing]
      if (note === undefined) {
        return $.evolve({ phase: "turn", playing, lit: null, step: 0 })
      }
      const step = $.evolve({ playing, lit: note }).run(WaitForNote.make({ token, wait: "note" }))
      return $.props.preferences.sound ? step.run(RingBell.make({ frequency: frequencyOf(note) })) : step
    },
    ClickedBell: ($, { bell }) => {
      if ($.model.phase !== "turn" || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const tune = makeTune(level, $.model.seed)
      const sound = $.props.preferences.sound
      const token = $.model.token + 1
      if (!tapFits(tune, $.model.step, bell)) {
        const step = $.evolve({
          level,
          token,
          phase: "listen",
          playing: -1,
          step: 0,
          lit: null,
          mistakes: $.model.mistakes + 1,
          oops: $.model.oops + 1
        }).run(WaitForNote.make({ token, wait: "replay" }))
        return sound ? step.run(BuzzBells.make({})) : step
      }
      const next = $.model.step + 1
      const rung = sound ? RingBell.make({ frequency: frequencyOf(bell) }) : null
      if (!tuneDone(tune, next)) {
        const step = $.evolve({ token, step: next, lit: bell }).run(WaitToUnlight.make({ token }))
        return rung === null ? step : step.run(rung)
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const round = $.model.round + 1
      const finished = round >= config.roundsPerSession
      const step = $.evolve({
        token,
        step: next,
        lit: bell,
        phase: "solved",
        ...played.session,
        dealt: level,
        round,
        finished,
        bumped: up
      }).run(WaitToUnlight.make({ token }))
      const marked = step.run(...markLevelUp(Game, played))
      const cued = sound
        ? marked
            .run(rung ?? RingBell.make({ frequency: frequencyOf(bell) }))
            .run(PlayCue.make({ cue: finished || up ? "fanfare" : "pop" }))
        : marked
      return finished ? cued.run(Celebrate.make({})) : cued.run(WaitBeforeNextRound.make({ round }))
    },
    CompletedWaitToUnlight: ($, { token }) => (token === $.model.token ? $.evolve({ lit: null }) : $.model),
    CompletedWaitBeforeNextRound: ($, { round }) => {
      if (round !== $.model.round || $.model.finished || $.model.phase !== "solved") {
        return $.model
      }
      const token = $.model.token + 1
      return $.evolve({
        ...freshRound,
        seed: nextSeed($.model.seed),
        token,
        phase: "listen",
        playing: -1,
        bumped: false
      }).run(WaitForNote.make({ token, wait: "start" }))
    },
    ClickedAgain: ($) =>
      $.evolve({
        ...freshRound,
        seed: nextSeed($.model.seed),
        round: 0,
        token: $.model.token + 1,
        finished: false,
        bumped: false
      })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = strings(text)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const tune = makeTune(model.dealt ?? level, model.seed)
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
        toggle: EchoBellsMessage.ToggledAge(),
        pick: (band) => EchoBellsMessage.PickedAge({ band })
      })
    ]
    const bells = Array.from({ length: tune.bells }, (_, bell) => bell)
    const stage = loading
      ? []
      : [
          h.div
            .key(`bells-${tune.bells}`)
            .class("flex flex-wrap items-end justify-center gap-[clamp(8px,2.5cqw,28px)] w-full max-w-[1900px] px-2")
            .attrs({ role: "group", "aria-label": s.bells })
            .children(
              bells.map((bell) =>
                h.button
                  .key(String(bell))
                  .class(
                    "relative w-[clamp(64px,min(28cqw,42cqh),480px)] aspect-[100/110] p-0 border-0 bg-transparent transition-transform duration-150 motion-reduce:transition-none",
                    model.lit === bell ? "-translate-y-2 scale-110 motion-safe:-rotate-6" : "active:scale-95",
                    model.phase !== "turn" && model.lit !== bell && "opacity-90"
                  )
                  .attrs({
                    type: "button",
                    "aria-label": fill(s.bell, { color: s.colors[colorAt(bell)] }),
                    "aria-pressed": String(model.lit === bell)
                  })
                  .disabled(model.phase !== "turn" || model.finished)
                  .on("click", EchoBellsMessage.ClickedBell({ bell }))
                  .children(BellArt(h, colorAt(bell), model.lit === bell))
              )
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: bells.slice(0, 4).map((bell) =>
                h.span
                  .key(String(bell))
                  .class("block w-16 aspect-[100/110] motion-safe:animate-bounce narrow:w-12")
                  .children(BellArt(h, colorAt(bell), false))
              ),
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: EchoBellsMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: EchoBellsMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const bubble =
      model.phase === "solved"
        ? Bubble(h, {
            key: "solved",
            tone: "bg-mint",
            icon: "sticker",
            children: [model.bumped ? s.levelUp : s.solved]
          })
        : model.phase === "listen"
          ? model.oops > 0 && model.playing < 0
            ? Bubble(h, { key: `oops-${model.oops}`, tone: "bg-blush", icon: "eye", children: [s.oops] })
            : Bubble(h, { key: "listen", tone: "bg-baby", icon: "music", children: [s.listen] })
          : model.phase === "turn"
            ? Bubble(h, { key: "turn", tone: "bg-mint", icon: "hand", children: [s.yourTurn] })
            : Bubble(h, { key: "ready", tone: "bg-butter", icon: "bell", children: [s.intro] })
    const side = [
      bubble,
      h.div
        .key("notes")
        .class(model.phase === "turn" ? "" : "invisible")
        .children(
          RoundDots(h, {
            look: "checks",
            done: model.step,
            total: tune.notes.length,
            label: fill(s.notes, { done: model.step, total: tune.notes.length })
          })
        ),
      h.div
        .key("actions")
        .class("grid grid-cols-1 gap-2 tall:flex", model.phase === "ready" && !loading && "motion-safe:animate-nudge")
        .children(
          PanelButton(h, {
            icon: model.phase === "ready" ? "play" : "rewind",
            label: model.phase === "ready" ? s.listenFirst : s.replay,
            message: EchoBellsMessage.ClickedListen(),
            tone: model.phase === "ready" ? "done" : "plain",
            big: model.phase === "ready",
            disabled: loading || model.phase === "listen" || model.phase === "solved" || model.finished
          })
        ),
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

export const EchoBellsPage = EchoBellsPageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      PlayCue.layer,
      GameProgressLayer,
      Layer.mergeAll(RingBell.layer, BuzzBells.layer).pipe(Layer.provide(LoomChimes.layerWebAudio))
    )
  )
)
