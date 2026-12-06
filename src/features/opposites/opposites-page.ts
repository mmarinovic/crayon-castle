import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Celebrate } from "../../commands/celebrate.ts"
import { GameProgressLayer, markLevel, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { SpeakWords } from "../../commands/speak-words.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { Bubble, PanelButton } from "../../components/game-kit/brain-kit.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { AppConfig } from "../../config.ts"
import { OppositePoles } from "../../constants/opposites.ts"
import type { OppositePole } from "../../constants/opposites.ts"
import { Preferences } from "../../domain/preferences.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { isAnswer, makeOppositesRound } from "../../engine/opposites.ts"
import type { OppositesRound } from "../../engine/opposites.ts"
import { nextSeed } from "../../engine/random.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"
import { OppositeArt } from "./components/opposite-art.ts"
import { Game, OppositesEvents, OppositesMessage, OppositesModel } from "./opposites-message.ts"

const config = AppConfig.opposites
const ladder = config.ladder

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(OppositesMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

export const WaitBeforeAsk = Command.make(
  "WaitBeforeAsk",
  { mode: "switch", args: { seed: Schema.Number } },
  ({ seed }) =>
    Effect.sleep(Duration.millis(config.speakDelayMs)).pipe(
      Effect.as(OppositesMessage.CompletedWaitBeforeAsk({ seed }))
    )
)

const freshRound = { mistakes: 0, oops: 0, missed: null, solved: false } as const

const strings = (text: Text) => text.strings.games[Game]

const say = (preferences: Preferences, words: string) =>
  preferences.voice ? [SpeakWords.make({ words, language: preferences.language })] : []

const askSoon = (preferences: Preferences, seed: number) => (preferences.voice ? [WaitBeforeAsk.make({ seed })] : [])

const otherPole = (round: OppositesRound): OppositePole =>
  OppositePoles[round.kind].find((pole) => pole !== round.ask) ?? round.ask

const missedText = (text: Text, round: OppositesRound): string => {
  const s = strings(text)
  return `${s.these[otherPole(round)]} ${s.asks[round.ask]}`
}

const askOf = (preferences: Preferences, round: OppositesRound): string =>
  strings(textFor(preferences.language)).asks[round.ask]

const roundOf = (model: OppositesModel, saved: ReadonlyArray<ProgressMark>): OppositesRound =>
  makeOppositesRound(model.shown ?? sessionLevel(model, saved, ladder), model.seed, model.recent)

export const OppositesPageNoDeps = Html.component({
  name: "OppositesPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: OppositesModel,
  message: OppositesMessage,
  events: OppositesEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, missed: null, bumped: false })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      seed: 0,
      round: 0,
      shown: null,
      recent: [],
      finished: false,
      ageOpen: false,
      bumped: false,
      ...freshRound
    }).run(rollSeed(OppositesMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(OppositesEvents.RequestedBack()),
    ToggledAge: ($) => $.evolve({ ageOpen: !$.model.ageOpen }),
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      const seed = nextSeed($.model.seed)
      const preferences = $.props.preferences
      return $.evolve({
        ...freshRound,
        ...session,
        seed,
        shown: session.level,
        recent: [],
        round: 0,
        finished: false,
        ageOpen: false,
        bumped: true
      }).run(markLevel(Game, session.level), ...cueIf(preferences.sound, "pop"), ...askSoon(preferences, seed))
    },
    CompletedWaitBeforeAsk: ($, { seed }) => {
      const model = $.model
      if (seed !== model.seed || model.shown === null || model.solved || model.finished || model.oops > 0) {
        return model
      }
      const preferences = $.props.preferences
      return $.evolve({}).run(...say(preferences, askOf(preferences, roundOf(model, savedMarks($.queries.progress)))))
    },
    ClickedListen: ($) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const shown = $.model.shown ?? sessionLevel($.model, savedMarks($.queries.progress), ladder)
      const round = makeOppositesRound(shown, $.model.seed, $.model.recent)
      const step = $.model.shown === null ? $.evolve({ shown }) : $.evolve({})
      return step.run(...say($.props.preferences, askOf($.props.preferences, round)))
    },
    TappedPicture: ($, { index }) => {
      if ($.model.shown === null || $.model.solved || $.model.finished) {
        return $.model
      }
      const preferences = $.props.preferences
      const saved = savedMarks($.queries.progress)
      const round = roundOf($.model, saved)
      if (!isAnswer(round, index)) {
        const step = $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: index })
        return step.run(
          ...cueIf(preferences.sound, "blip"),
          ...say(preferences, missedText(textFor(preferences.language), round))
        )
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const s = strings(textFor(preferences.language))
      const step = $.evolve({
        missed: null,
        solved: true,
        ...played.session,
        round: next,
        finished,
        bumped: up
      })
      const cued = step.run(
        ...markLevelUp(Game, played),
        ...cueIf(preferences.sound, finished || up ? "fanfare" : "pop"),
        ...say(preferences, fill(s.solved, { pair: s.pairs[round.kind] }))
      )
      return finished ? cued.run(Celebrate.make({})) : cued.run(WaitBeforeNextRound.make({ round: next }))
    },
    CompletedWaitBeforeNextRound: ($, { round }) => {
      if (round !== $.model.round || $.model.finished || !$.model.solved) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const recent = [...$.model.recent, roundOf($.model, saved).kind]
      const seed = nextSeed($.model.seed)
      const shown = sessionLevel($.model, saved, ladder)
      const preferences = $.props.preferences
      return $.evolve({ ...freshRound, seed, shown, recent, bumped: false }).run(...askSoon(preferences, seed))
    },
    ClickedAgain: ($) => {
      const seed = nextSeed($.model.seed)
      const shown = sessionLevel($.model, savedMarks($.queries.progress), ladder)
      const preferences = $.props.preferences
      return $.evolve({ ...freshRound, seed, shown, recent: [], round: 0, finished: false, bumped: false }).run(
        ...askSoon(preferences, seed)
      )
    }
  },
  view: (h, model) => {
    const preferences = h.props.preferences
    const text = textFor(preferences.language)
    const s = strings(text)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const meter = sessionLevel(model, saved, ladder)
    const started = model.shown !== null
    const round = roundOf(model, saved)
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: s.intro, preferences }
          })
        ),
      LevelMeter(h, { look: "badge", level: meter, label: fill(s.level, { level: meter }), bumped: model.bumped }),
      AgeChip(h, {
        variant: "menu",
        look: "row",
        band: sessionBand(model, saved, ladder),
        open: model.ageOpen,
        label: s.age,
        groupLabel: s.pickAge,
        bandLabel: (band) => fill(s.ageBand, { band }),
        toggle: OppositesMessage.ToggledAge(),
        pick: (band) => OppositesMessage.PickedAge({ band })
      })
    ]
    const pictures = round.amounts.map((amount, index) =>
      h.button
        .key(`${index}-${model.missed === index ? model.oops : 0}`)
        .class(
          "grid place-items-center w-[clamp(120px,max(min(44cqw,70cqh),min(80cqw,44cqh)),340px)] aspect-square p-[clamp(8px,2cqw,20px)] border-3 border-ink rounded-5xl shadow-hard-5 transition-transform duration-150 active:scale-95 motion-reduce:transition-none",
          model.solved && index === round.answer
            ? "bg-butter motion-safe:animate-bounce"
            : model.missed === index
              ? "motion-safe:animate-swirl bg-blush"
              : "bg-card",
          model.solved && index !== round.answer && "opacity-60"
        )
        .attrs({ type: "button", "aria-label": fill(s.picture, { number: index + 1 }) })
        .disabled(!started || model.solved || model.finished)
        .on("click", OppositesMessage.TappedPicture({ index }))
        .children(OppositeArt(h, round.kind, amount))
    )
    const stage = loading
      ? []
      : [
          h.div
            .key(`pictures-${model.seed}`)
            .class(
              "flex flex-wrap items-center justify-center content-center gap-[clamp(12px,4cqw,40px)] size-full p-[2cqh]",
              !started && "opacity-40"
            )
            .attrs({ role: "group", "aria-label": s.pictures })
            .children(pictures),
          !started &&
            h.div
              .key("start")
              .class("absolute inset-0 grid place-items-center")
              .children(
                h.div.class("flex w-[min(320px,80%)]").children(
                  PanelButton(h, {
                    icon: "play",
                    label: s.start,
                    message: OppositesMessage.ClickedListen(),
                    tone: "primary",
                    big: true
                  })
                )
              ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: round.amounts.map((amount, index) =>
                h.span
                  .key(String(index))
                  .class("block size-16 motion-safe:animate-bounce narrow:size-12")
                  .children(OppositeArt(h, round.kind, amount))
              ),
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: OppositesMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: OppositesMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const solvedText = fill(s.solved, { pair: s.pairs[round.kind] })
    const bubble = model.solved
      ? Bubble(h, {
          key: "solved",
          tone: "bg-mint",
          icon: "sticker",
          children: [model.bumped ? `${solvedText} ${s.levelUp}` : solvedText]
        })
      : model.missed !== null
        ? Bubble(h, { key: `oops-${model.oops}`, tone: "bg-blush", icon: "eye", children: [missedText(text, round)] })
        : Bubble(h, {
            key: `ask-${model.seed}`,
            tone: "bg-butter",
            icon: "ear",
            children: [started ? s.asks[round.ask] : s.intro]
          })
    const side = [
      bubble,
      preferences.voice &&
        started &&
        !model.finished &&
        h.div
          .key("listen")
          .class("flex")
          .children(
            PanelButton(h, {
              icon: "speak",
              label: s.listen,
              message: OppositesMessage.ClickedListen(),
              disabled: model.solved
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

export const OppositesPage = OppositesPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
