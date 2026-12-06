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
import { namedInk } from "../../constants/color-names.ts"
import type { ColorWord } from "../../constants/color-names.ts"
import type { LanguageCode } from "../../domain/language.ts"
import { Preferences } from "../../domain/preferences.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { isTarget, makeColorWordsRound, otherLanguage } from "../../engine/color-words.ts"
import type { ColorWordsRound } from "../../engine/color-words.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { nextSeed } from "../../engine/random.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { LanguageCodes } from "../../generated/locales.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"
import { ColorWordsEvents, ColorWordsMessage, ColorWordsModel, Game } from "./color-words-message.ts"
import { LanguageSwitch } from "./components/language-switch.ts"
import { PaintPot } from "./components/paint-pot.ts"

const config = AppConfig.colorWords
const ladder = config.ladder

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(ColorWordsMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

export const WaitBeforeAsk = Command.make(
  "WaitBeforeAsk",
  { mode: "switch", args: { seed: Schema.Number } },
  ({ seed }) =>
    Effect.sleep(Duration.millis(config.speakDelayMs)).pipe(
      Effect.as(ColorWordsMessage.CompletedWaitBeforeAsk({ seed }))
    )
)

const freshRound = { mistakes: 0, oops: 0, missed: null, solved: false } as const

const strings = (text: Text) => text.strings.games[Game]

const wordIn = (language: LanguageCode, color: ColorWord): string =>
  textFor(language).strings.crayons[color].toLocaleLowerCase(language)

interface Said {
  readonly words: string
  readonly language: LanguageCode
}

const askFor = (language: LanguageCode, second: boolean, color: ColorWord): Said => {
  const other = otherLanguage(language, LanguageCodes)
  return second
    ? { words: wordIn(other, color), language: other }
    : { words: fill(strings(textFor(language)).ask, { color: wordIn(language, color) }), language }
}

const shownAsk = (language: LanguageCode, second: boolean, color: ColorWord): string => {
  const s = strings(textFor(language))
  return second
    ? fill(s.askOther, { color: wordIn(otherLanguage(language, LanguageCodes), color) })
    : fill(s.ask, { color: wordIn(language, color) })
}

const say = (preferences: Preferences, said: Said) =>
  preferences.voice ? [SpeakWords.make({ words: said.words, language: said.language })] : []

const askSoon = (preferences: Preferences, seed: number) => (preferences.voice ? [WaitBeforeAsk.make({ seed })] : [])

const potSize = (count: number): string =>
  count <= 4
    ? "w-[clamp(72px,min(40cqw,40cqh),320px)]"
    : count <= 6
      ? "w-[clamp(64px,min(28cqw,28cqh),280px)]"
      : "w-[clamp(56px,min(22cqw,23cqh),240px)]"

const roundOf = (model: ColorWordsModel, saved: ReadonlyArray<ProgressMark>): ColorWordsRound =>
  makeColorWordsRound(model.shown ?? sessionLevel(model, saved, ladder), model.seed, model.recent)

export const ColorWordsPageNoDeps = Html.component({
  name: "ColorWordsPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: ColorWordsModel,
  message: ColorWordsMessage,
  events: ColorWordsEvents,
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
      second: false,
      finished: false,
      ageOpen: false,
      bumped: false,
      ...freshRound
    }).run(rollSeed(ColorWordsMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(ColorWordsEvents.RequestedBack()),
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
      const round = roundOf(model, savedMarks($.queries.progress))
      return $.evolve({}).run(...say(preferences, askFor(preferences.language, model.second, round.target)))
    },
    PickedSecondLanguage: ($, { second }) => {
      const step = $.evolve({ second })
      if ($.model.shown === null || $.model.solved || $.model.finished || second === $.model.second) {
        return step
      }
      const round = roundOf($.model, savedMarks($.queries.progress))
      return step.run(...say($.props.preferences, askFor($.props.preferences.language, second, round.target)))
    },
    ClickedListen: ($) => {
      const saved = savedMarks($.queries.progress)
      const shown = $.model.shown ?? sessionLevel($.model, saved, ladder)
      const round = makeColorWordsRound(shown, $.model.seed, $.model.recent)
      const step = $.model.shown === null ? $.evolve({ shown }) : $.evolve({})
      return $.model.solved || $.model.finished
        ? $.model
        : step.run(...say($.props.preferences, askFor($.props.preferences.language, $.model.second, round.target)))
    },
    TappedColor: ($, { color }) => {
      if ($.model.shown === null || $.model.solved || $.model.finished) {
        return $.model
      }
      const preferences = $.props.preferences
      const language = preferences.language
      const saved = savedMarks($.queries.progress)
      const round = roundOf($.model, saved)
      const spoken = $.model.second ? otherLanguage(language, LanguageCodes) : language
      if (!isTarget(round, color)) {
        const step = $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: color })
        const named = $.model.second
          ? wordIn(spoken, color)
          : `${fill(strings(textFor(language)).oops, { color: wordIn(language, color) })} ${askFor(language, false, round.target).words}`
        return step.run(...cueIf(preferences.sound, "blip"), ...say(preferences, { words: named, language: spoken }))
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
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
        ...($.model.second ? say(preferences, { words: wordIn(language, color), language }) : [])
      )
      return finished ? cued.run(Celebrate.make({})) : cued.run(WaitBeforeNextRound.make({ round: next }))
    },
    CompletedWaitBeforeNextRound: ($, { round }) => {
      if (round !== $.model.round || $.model.finished || !$.model.solved) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const target = roundOf($.model, saved).target
      const recent = [...$.model.recent, target]
      const seed = nextSeed($.model.seed)
      const shown = sessionLevel($.model, saved, ladder)
      return $.evolve({ ...freshRound, seed, shown, recent, bumped: false }).run(...askSoon($.props.preferences, seed))
    },
    ClickedAgain: ($) => {
      const seed = nextSeed($.model.seed)
      const shown = sessionLevel($.model, savedMarks($.queries.progress), ladder)
      return $.evolve({ ...freshRound, seed, shown, recent: [], round: 0, finished: false, bumped: false }).run(
        ...askSoon($.props.preferences, seed)
      )
    }
  },
  view: (h, model) => {
    const preferences = h.props.preferences
    const language = preferences.language
    const text = textFor(language)
    const s = strings(text)
    const other = otherLanguage(language, LanguageCodes)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const meter = sessionLevel(model, saved, ladder)
    const round = roundOf(model, saved)
    const started = model.shown !== null
    const spoken = model.second ? other : language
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
        toggle: ColorWordsMessage.ToggledAge(),
        pick: (band) => ColorWordsMessage.PickedAge({ band })
      })
    ]
    const pots = round.choices.map((color) =>
      h.button
        .key(`${color}-${model.missed === color ? model.oops : 0}`)
        .class(
          "grid place-items-center aspect-square p-2 border-3 border-ink rounded-4xl shadow-hard-3 transition-transform duration-150 active:scale-95 motion-reduce:transition-none",
          potSize(round.choices.length),
          model.solved && color === round.target
            ? "bg-butter motion-safe:animate-bounce"
            : model.missed === color
              ? "motion-safe:animate-swirl bg-blush"
              : "bg-card",
          model.solved && color !== round.target && "opacity-60"
        )
        .attrs({ type: "button", "aria-label": wordIn(spoken, color) })
        .disabled(!started || model.solved || model.finished)
        .on("click", ColorWordsMessage.TappedColor({ color }))
        .children(PaintPot(h, namedInk(color)))
    )
    const stage = loading
      ? []
      : [
          h.div
            .key(`pots-${model.seed}`)
            .class(
              "flex flex-wrap items-center justify-center content-center gap-[clamp(8px,2.5cqw,24px)] size-full p-[2cqh]",
              !started && "opacity-40"
            )
            .attrs({ role: "group", "aria-label": s.colors })
            .children(pots),
          !started &&
            h.div
              .key("start")
              .class("absolute inset-0 grid place-items-center")
              .children(
                h.div.class("flex w-[min(320px,80%)]").children(
                  PanelButton(h, {
                    icon: "play",
                    label: s.start,
                    message: ColorWordsMessage.ClickedListen(),
                    tone: "primary",
                    big: true
                  })
                )
              ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: round.choices.slice(0, 3).map((color) =>
                h.span
                  .key(color)
                  .class("block size-14 motion-safe:animate-bounce narrow:size-11")
                  .children(PaintPot(h, namedInk(color)))
              ),
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: ColorWordsMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: ColorWordsMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const solvedText = model.second
      ? fill(s.yesOther, { other: wordIn(other, round.target), home: wordIn(language, round.target) })
      : fill(s.yes, { color: wordIn(language, round.target) })
    const bubble = model.solved
      ? Bubble(h, {
          key: "solved",
          tone: "bg-mint",
          icon: "sticker",
          children: [model.bumped ? `${solvedText} ${s.levelUp}` : solvedText]
        })
      : model.missed !== null
        ? Bubble(h, {
            key: `oops-${model.oops}`,
            tone: "bg-blush",
            icon: "ear",
            children: [
              `${fill(s.oops, { color: wordIn(spoken, model.missed) })} ${shownAsk(language, model.second, round.target)}`
            ]
          })
        : Bubble(h, {
            key: `ask-${model.seed}-${model.second ? "other" : "home"}`,
            tone: "bg-butter",
            icon: "ear",
            children: [started ? shownAsk(language, model.second, round.target) : s.intro]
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
              message: ColorWordsMessage.ClickedListen(),
              disabled: model.solved
            })
          ),
      h.div.key("switch").children(
        LanguageSwitch(h, {
          label: s.wordsIn,
          home: text.strings.ui.languageNames[language],
          other: text.strings.ui.languageNames[other],
          second: model.second,
          pick: (second) => ColorWordsMessage.PickedSecondLanguage({ second })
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

export const ColorWordsPage = ColorWordsPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
