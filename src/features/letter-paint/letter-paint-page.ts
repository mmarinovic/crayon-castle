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
import { LetterColorIds, namedInk } from "../../constants/color-names.ts"
import type { LetterColor } from "../../constants/color-names.ts"
import type { LanguageCode } from "../../domain/language.ts"
import { Preferences } from "../../domain/preferences.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import {
  alphabetOf,
  letterPaintLevel,
  letterWords,
  makeLetterRound,
  shownLetter,
  startsWithLetter
} from "../../engine/letter-paint.ts"
import type { LetterRound, LetterWord } from "../../engine/letter-paint.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { nextSeed } from "../../engine/random.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"
import { CrayonCards } from "./components/crayon-card.ts"
import { LetterArt } from "./components/letter-art.ts"
import { Game, LetterPaintEvents, LetterPaintMessage, LetterPaintModel } from "./letter-paint-message.ts"
import type { PaintedLetter } from "./letter-paint-message.ts"

const config = AppConfig.letterPaint
const ladder = config.ladder

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(LetterPaintMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

export const WaitBeforeAsk = Command.make(
  "WaitBeforeAsk",
  { mode: "switch", args: { seed: Schema.Number } },
  ({ seed }) =>
    Effect.sleep(Duration.millis(config.speakDelayMs)).pipe(
      Effect.as(LetterPaintMessage.CompletedWaitBeforeAsk({ seed }))
    )
)

const freshRound = { mistakes: 0, oops: 0, missed: null, solved: false } as const

const strings = (text: Text) => text.strings.games[Game]

const colorName = (text: Text, color: LetterColor): string => text.strings.crayons[color]

interface Letters {
  readonly words: ReadonlyArray<LetterWord>
  readonly alphabet: ReadonlyArray<string>
}

const lettersFor = (language: LanguageCode): Letters => {
  const text = textFor(language)
  const alphabet = alphabetOf(strings(text).alphabet)
  return { words: letterWords(text.strings.crayons, alphabet, language), alphabet }
}

export const roundFor = (
  language: LanguageCode,
  level: number,
  seed: number,
  painted: ReadonlyArray<PaintedLetter>
) => {
  const letters = lettersFor(language)
  return makeLetterRound(
    level,
    seed,
    letters.words,
    letters.alphabet,
    painted.map((done) => done.letter)
  )
}

export const answerOf = (language: LanguageCode, round: LetterRound): LetterColor | undefined =>
  round.crayons.find((color) => startsWithLetter(lettersFor(language).words, round.letter, color))

const letterOf = (language: LanguageCode, color: LetterColor): string =>
  lettersFor(language).words.find((word) => word.color === color)?.letter ?? ""

const display = (language: LanguageCode, level: number, letter: string): string =>
  shownLetter(letter, letterPaintLevel(level).lowercase, language)

const askText = (language: LanguageCode, level: number, letter: string): string =>
  fill(strings(textFor(language)).ask, { letter: display(language, level, letter) })

const spokenAsk = (language: LanguageCode, letter: string): string => fill(strings(textFor(language)).ask, { letter })

const say = (preferences: Preferences, words: string) =>
  preferences.voice ? [SpeakWords.make({ words, language: preferences.language })] : []

const askSoon = (preferences: Preferences, seed: number) => (preferences.voice ? [WaitBeforeAsk.make({ seed })] : [])

const shownName = (language: LanguageCode, level: number, name: string): string =>
  letterPaintLevel(level).lowercase ? name.toLocaleLowerCase(language) : name

const paintedBefore = (model: LetterPaintModel): ReadonlyArray<PaintedLetter> =>
  model.solved ? model.painted.slice(0, -1) : model.painted

const roundOf = (model: LetterPaintModel, language: LanguageCode, saved: ReadonlyArray<ProgressMark>) =>
  roundFor(language, model.shown ?? sessionLevel(model, saved, ladder), model.seed, paintedBefore(model))

export const LetterPaintPageNoDeps = Html.component({
  name: "LetterPaintPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: LetterPaintModel,
  message: LetterPaintMessage,
  events: LetterPaintEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, missed: null, bumped: false })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      seed: 0,
      round: 0,
      shown: null,
      painted: [],
      finished: false,
      ageOpen: false,
      bumped: false,
      ...freshRound
    }).run(rollSeed(LetterPaintMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(LetterPaintEvents.RequestedBack()),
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
        painted: [],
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
      const round = roundOf(model, preferences.language, savedMarks($.queries.progress))
      return $.evolve({}).run(...say(preferences, spokenAsk(preferences.language, round.letter)))
    },
    ClickedListen: ($) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const language = $.props.preferences.language
      const shown = $.model.shown ?? sessionLevel($.model, savedMarks($.queries.progress), ladder)
      const round = roundFor(language, shown, $.model.seed, $.model.painted)
      const step = $.model.shown === null ? $.evolve({ shown }) : $.evolve({})
      return step.run(...say($.props.preferences, spokenAsk(language, round.letter)))
    },
    TappedCrayon: ($, { color }) => {
      if ($.model.shown === null || $.model.solved || $.model.finished) {
        return $.model
      }
      const preferences = $.props.preferences
      const language = preferences.language
      const text = textFor(language)
      const s = strings(text)
      const saved = savedMarks($.queries.progress)
      const round = roundOf($.model, language, saved)
      const word = colorName(text, color)
      if (!startsWithLetter(lettersFor(language).words, round.letter, color)) {
        const step = $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: color })
        return step.run(
          ...cueIf(preferences.sound, "blip"),
          ...say(preferences, fill(s.oops, { word, other: letterOf(language, color) }))
        )
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        missed: null,
        solved: true,
        painted: [...$.model.painted, { letter: round.letter, color }],
        ...played.session,
        round: next,
        finished,
        bumped: up
      })
      const cued = step.run(
        ...markLevelUp(Game, played),
        ...cueIf(preferences.sound, finished || up ? "fanfare" : "pop"),
        ...say(preferences, fill(s.yes, { word, letter: round.letter }))
      )
      return finished ? cued.run(Celebrate.make({})) : cued.run(WaitBeforeNextRound.make({ round: next }))
    },
    CompletedWaitBeforeNextRound: ($, { round }) => {
      if (round !== $.model.round || $.model.finished || !$.model.solved) {
        return $.model
      }
      const preferences = $.props.preferences
      const seed = nextSeed($.model.seed)
      const shown = sessionLevel($.model, savedMarks($.queries.progress), ladder)
      return $.evolve({ ...freshRound, seed, shown, bumped: false }).run(...askSoon(preferences, seed))
    },
    ClickedAgain: ($) => {
      const preferences = $.props.preferences
      const seed = nextSeed($.model.seed)
      const shown = sessionLevel($.model, savedMarks($.queries.progress), ladder)
      return $.evolve({ ...freshRound, seed, shown, painted: [], round: 0, finished: false, bumped: false }).run(
        ...askSoon(preferences, seed)
      )
    }
  },
  view: (h, model) => {
    const preferences = h.props.preferences
    const language = preferences.language
    const text = textFor(language)
    const s = strings(text)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const meter = sessionLevel(model, saved, ladder)
    const level = model.shown ?? meter
    const started = model.shown !== null
    const round = roundOf(model, language, saved)
    const letter = display(language, level, round.letter)
    const done = model.solved ? model.painted.at(-1) : undefined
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
        toggle: LetterPaintMessage.ToggledAge(),
        pick: (band) => LetterPaintMessage.PickedAge({ band })
      })
    ]
    const stage = loading
      ? []
      : [
          h.div
            .key(`letter-${model.seed}`)
            .class("flex flex-col items-center justify-center gap-[4cqh] size-full py-[2cqh]")
            .children(
              h.div
                .key("letter")
                .class(
                  "grid place-items-center w-[min(62cqw,54cqh)] tall:w-[min(62cqw,46cqh)] aspect-square p-[2cqh] border-3 border-ink rounded-5xl bg-card shadow-hard-5",
                  model.missed !== null && "motion-safe:animate-swirl",
                  model.solved && "scale-105 bg-butter"
                )
                .attrs({ role: "img", "aria-label": fill(s.letter, { letter }) })
                .children(
                  h.div
                    .key(`art-${model.oops}`)
                    .class("size-full")
                    .children(
                      LetterArt(h, {
                        letter,
                        ink: done === undefined ? null : namedInk(done.color),
                        size: "stage"
                      })
                    )
                ),
              CrayonCards(h, {
                label: s.crayons,
                choices: round.crayons.map((color) => {
                  const name = shownName(language, level, colorName(text, color))
                  return {
                    id: color,
                    ink: namedInk(color),
                    name,
                    first: name.slice(0, letterOf(language, color).length)
                  }
                }),
                picked: done?.color ?? null,
                missed: model.missed,
                oops: model.oops,
                disabled: !started || model.solved || model.finished,
                pick: (color) =>
                  LetterPaintMessage.TappedCrayon({ color: LetterColorIds.find((id) => id === color) ?? "red" })
              })
            ),
          !started &&
            h.div
              .key("start")
              .class("absolute inset-0 grid place-items-center bg-bg/60")
              .children(
                h.div.class("flex w-[min(320px,80%)]").children(
                  PanelButton(h, {
                    icon: "play",
                    label: s.start,
                    message: LetterPaintMessage.ClickedListen(),
                    tone: "primary",
                    big: true
                  })
                )
              ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: model.painted.map((painted, index) =>
                h.span
                  .key(`${index}-${painted.letter}`)
                  .class("block size-14 motion-safe:animate-bounce narrow:size-11")
                  .children(
                    LetterArt(h, {
                      letter: display(language, level, painted.letter),
                      ink: namedInk(painted.color),
                      size: "small"
                    })
                  )
              ),
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: LetterPaintMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: LetterPaintMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const solvedText =
      done === undefined
        ? ""
        : fill(s.yes, { word: colorName(text, done.color), letter: display(language, level, done.letter) })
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
              fill(s.oops, {
                word: colorName(text, model.missed),
                other: display(language, level, letterOf(language, model.missed))
              })
            ]
          })
        : Bubble(h, {
            key: `ask-${model.seed}`,
            tone: "bg-butter",
            icon: "letter",
            children: [started ? askText(language, level, round.letter) : s.intro]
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
              message: LetterPaintMessage.ClickedListen(),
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

export const LetterPaintPage = LetterPaintPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
