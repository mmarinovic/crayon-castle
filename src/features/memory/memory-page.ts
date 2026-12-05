import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { GameProgressLayer, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AppConfig } from "../../config.ts"
import { Stickers } from "../../constants/stickers.ts"
import { Preferences } from "../../domain/preferences.ts"
import { finishRound, newLevelSession, sessionLevel, startSession } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import {
  cardsAtLevel,
  dealMemory,
  flipCard,
  hideMismatch,
  isWon,
  levelOfCards,
  memoryMistakes,
  memoryRoundRules
} from "../../engine/memory.ts"
import type { MemoryGame } from "../../engine/memory.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { exampleChoices } from "../../components/game-kit/picture-picker.ts"
import { PlayRail, RailButton, RailDivider, RailLayout, stageArea } from "../../components/game-kit/rail-layout.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { BigButton } from "../../components/game-kit/play-controls.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed, seededRandom, shuffle } from "../../engine/random.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { MemoryFace, MemoryMessage, MemoryModel } from "./memory-message.ts"
import { CardGrid } from "./components/memory-cards.ts"
import { MemorySetup } from "./components/memory-setup.ts"
import { Handover, MoveDots, TeamTally, TeamToken, teamName } from "./components/team-tokens.ts"

const Game = "memory" as const

export const WaitBeforeFlipBack = Command.make("WaitBeforeFlipBack", {}, () =>
  Effect.sleep(Duration.millis(AppConfig.memory.mismatchDelayMs)).pipe(
    Effect.as(MemoryMessage.CompletedWaitBeforeFlipBack())
  )
)

const counts = AppConfig.memory.cardCounts

const ladder = AppConfig.memory.ladder

const cardsAt = (level: number): number => cardsAtLevel(counts, level)

interface Deal {
  readonly game: MemoryGame<number>
  readonly art: ReadonlyArray<MemoryFace>
}

const deal = (seed: number, cards: number, players: number, starter: number): Deal => {
  const random = seededRandom(seed)
  const pairs = Math.floor(cards / 2)
  const stickers = Math.min(Stickers.length, Math.round(pairs * AppConfig.memory.stickerShare))
  const stickerFaces = shuffle(Stickers, random)
    .slice(0, stickers)
    .map((sticker) => MemoryFace.cases.Sticker.make({ id: sticker.id }))
  const pictureFaces = exampleChoices(seed, pairs - stickerFaces.length, "en").map((choice) =>
    MemoryFace.cases.Picture.make({ image: choice.image })
  )
  const art = [...stickerFaces, ...pictureFaces]
  const game = dealMemory(
    art.map((_, index) => index),
    cards,
    players,
    random
  )
  return { game: { ...game, turn: starter % game.players }, art }
}

const changeNote = (model: MemoryModel, text: Text): string | null =>
  model.change === "up"
    ? text.strings.games[Game].moreCards
    : model.change === "down"
      ? text.strings.games[Game].fewerCards
      : null

const startGame = (model: MemoryModel, saved: ReadonlyArray<ProgressMark>, starter: number) => {
  const seed = nextSeed(model.seed)
  const session = startSession(model, saved, ladder)
  return {
    ...(model.players === 1 ? session : { ...session, wins: 0, struggles: 0 }),
    seed,
    starter,
    handover: false,
    change: null,
    ...deal(seed, cardsAt(session.level), model.players, starter)
  }
}

export const MemoryPageNoDeps = Html.component({
  name: "MemoryPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: MemoryModel,
  message: MemoryMessage,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) }
  },
  restore: (model) => ({ ...model, handover: false })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      players: 1,
      starter: 0,
      seed: 0,
      game: null,
      art: [],
      handover: false,
      change: null
    }).run(rollSeed(MemoryMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ seed }),
    PickedCards: ($, { cards }) => {
      const step = $.evolve({ ...newLevelSession, level: levelOfCards(counts, cards) })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    PickedPlayers: ($, { players }) => {
      const step = $.evolve({ players })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedStart: ($) => {
      return $.evolve(startGame($.model, savedMarks($.queries.progress), 0))
    },
    ClickedAgain: ($) => {
      const starter = $.model.players > 1 ? ($.model.starter + 1) % $.model.players : 0
      return $.evolve(startGame($.model, savedMarks($.queries.progress), starter))
    },
    ClickedChangeGame: ($) => $.evolve({ game: null, handover: false, change: null }),
    ClickedCard: ($, { index }) => {
      const game = $.model.game
      if (game === null || $.model.handover) {
        return $.model
      }
      const { game: next, outcome } = flipCard(game, index)
      if (outcome === "ignored") {
        return $.model
      }
      const sound = $.props.preferences.sound
      if (outcome === "mismatch") {
        const step = $.evolve({ game: next }).run(WaitBeforeFlipBack.make({}))
        return step.run(...cueIf(sound, "blip"))
      }
      if (outcome !== "won") {
        const step = $.evolve({ game: next })
        return step.run(...cueIf(sound, outcome === "match" ? "pop" : "blip"))
      }
      if (next.players > 1) {
        return $.evolve({ game: next, change: null }).run(Celebrate.make({}), ...cueIf(sound, "fanfare"))
      }
      const judged = judgeRound(memoryMistakes(next), memoryRoundRules(next.faces.length, AppConfig.memory))
      const played = finishRound($.model, savedMarks($.queries.progress), judged, ladder)
      return $.evolve({
        ...played.session,
        game: next,
        change: played.move === "stay" ? null : played.move
      }).run(Celebrate.make({}), ...markLevelUp(Game, played), ...cueIf(sound, "fanfare"))
    },
    CompletedWaitBeforeFlipBack: ($) => {
      const game = $.model.game
      if (game === null) {
        return $.model
      }
      const next = hideMismatch(game)
      const handover = next.players > 1 && next.turn !== game.turn
      return $.evolve({ game: next, handover })
    },
    ClickedReady: ($) => {
      const step = $.evolve({ handover: false })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    }
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games[Game]
    const game = model.game
    const header = GameHeader(h, {
      text,
      title: text.strings.apps[Game].name,
      speak: {
        text:
          game !== null && game.players > 1 && !isWon(game)
            ? fill(strings.turnOf, { team: teamName(text, game.turn) })
            : strings.intro,
        preferences: h.props.preferences
      }
    })
    if (game === null) {
      const chosen = cardsAt(sessionLevel(model, savedMarks(h.queries.progress), ladder))
      return MemorySetup(h, { header: [header], counts, chosen, players: model.players }, text)
    }
    const won = isWon(game)
    const together = game.players > 1
    return RailLayout(h).children(
      h.div
        .class("[grid-area:head] flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0")
        .children(
          h.div.class("mr-auto").children(header),
          together &&
            h.div
              .class("flex items-center gap-3")
              .children(Array.from({ length: game.players }, (_, team) => TeamToken(h, game, team, text)))
        ),
      h.div.class(stageArea, "flex flex-col items-center gap-2").children(
        MoveDots(h, game.moves, text),
        h.div
          .class("relative flex-1 min-h-0 w-full grid place-items-center @container-size")
          .children(CardGrid(h, game, model.art, text)),
        model.handover && !won && Handover(h, game, text, h.props.preferences),
        won &&
          FinishCard(h, {
            look: "bottom",
            title: together ? strings.togetherWon : strings.won,
            detail: together ? strings.togetherBody : changeNote(model, text),
            actions: [
              together && TeamTally(h, game, text),
              BigButton(h, {
                icon: "shuffle",
                label: strings.again,
                message: MemoryMessage.ClickedAgain(),
                tone: "primary"
              }),
              BigButton(h, {
                icon: "settings",
                label: strings.newGame,
                message: MemoryMessage.ClickedChangeGame(),
                tone: "done"
              })
            ]
          })
      ),
      PlayRail(h).children(
        RailButton(h, { icon: "shuffle", label: strings.again, message: MemoryMessage.ClickedAgain() }),
        RailDivider(h),
        RailButton(h, { icon: "settings", label: strings.newGame, message: MemoryMessage.ClickedChangeGame() })
      )
    )
  }
})

export const MemoryPage = MemoryPageNoDeps.pipe(Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer)))
