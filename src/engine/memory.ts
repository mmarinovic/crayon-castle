import { shuffle } from "./random.ts"
import type { Random } from "./random.ts"
import type { RoundRules } from "./staircase.ts"

export interface MemoryGame<Face = string> {
  readonly faces: ReadonlyArray<Face>
  readonly open: ReadonlyArray<number>
  readonly owners: ReadonlyArray<number | null>
  readonly moves: number
  readonly players: number
  readonly turn: number
  readonly scores: ReadonlyArray<number>
}

type MemoryOutcome = "ignored" | "first" | "match" | "mismatch" | "won"

export interface MemoryStep<Face = string> {
  readonly game: MemoryGame<Face>
  readonly outcome: MemoryOutcome
}

export const dealMemory = <Face>(
  faces: ReadonlyArray<Face>,
  cards: number,
  players: number,
  random: Random
): MemoryGame<Face> => {
  const pairs = Math.floor(cards / 2)
  const chosen = shuffle(faces, random).slice(0, pairs)
  const deck = shuffle([...chosen, ...chosen], random)
  return {
    faces: deck,
    open: [],
    owners: deck.map(() => null),
    moves: 0,
    players: Math.max(1, players),
    turn: 0,
    scores: Array.from({ length: Math.max(1, players) }, () => 0)
  }
}

export const isMatched = <Face>(game: MemoryGame<Face>, index: number): boolean => (game.owners[index] ?? null) !== null

export const isFaceUp = <Face>(game: MemoryGame<Face>, index: number): boolean =>
  isMatched(game, index) || game.open.includes(index)

export const isWon = <Face>(game: MemoryGame<Face>): boolean =>
  game.faces.length > 0 && game.owners.every((owner) => owner !== null)

const isWaiting = <Face>(game: MemoryGame<Face>): boolean => game.open.length >= 2

export const flipCard = <Face>(game: MemoryGame<Face>, index: number): MemoryStep<Face> => {
  if (index < 0 || index >= game.faces.length || isWaiting(game) || isFaceUp(game, index) || isWon(game)) {
    return { game, outcome: "ignored" }
  }
  const first = game.open[0]
  if (first === undefined) {
    return { game: { ...game, open: [index] }, outcome: "first" }
  }
  const moves = game.moves + 1
  if (game.faces[first] !== game.faces[index]) {
    return { game: { ...game, open: [first, index], moves }, outcome: "mismatch" }
  }
  const owners = game.owners.map((owner, card) => (card === first || card === index ? game.turn : owner))
  const scores = game.scores.map((score, player) => (player === game.turn ? score + 1 : score))
  const next: MemoryGame<Face> = { ...game, open: [], owners, scores, moves }
  return { game: next, outcome: isWon(next) ? "won" : "match" }
}

export const hideMismatch = <Face>(game: MemoryGame<Face>): MemoryGame<Face> =>
  isWaiting(game) ? { ...game, open: [], turn: (game.turn + 1) % game.players } : game

export const winners = <Face>(game: MemoryGame<Face>): ReadonlyArray<number> => {
  const best = Math.max(...game.scores)
  return game.scores.flatMap((score, player) => (score === best ? [player] : []))
}

export interface MemoryShares {
  readonly cleanShare: number
  readonly struggleShare: number
}

export const memoryRoundRules = (cards: number, shares: MemoryShares): RoundRules => {
  const pairs = Math.floor(cards / 2)
  return {
    cleanMistakes: Math.round(pairs * shares.cleanShare),
    struggleMistakes: Math.round(pairs * shares.struggleShare)
  }
}

export const memoryMistakes = <Face>(game: MemoryGame<Face>): number => game.moves - Math.floor(game.faces.length / 2)

export const cardsAtLevel = (counts: readonly [number, ...Array<number>], level: number): number =>
  counts[Math.max(0, Math.min(counts.length, level) - 1)] ?? counts[0]

export const levelOfCards = (counts: ReadonlyArray<number>, cards: number): number =>
  Math.max(1, counts.findIndex((count) => count >= cards) + 1)
