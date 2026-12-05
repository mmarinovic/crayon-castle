import { cellOf } from "../../../engine/treasure-map.ts"
import type { Clue, ThingKind, TreasureRound } from "../../../engine/treasure-map.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"

export const thingNames = (text: Text, kind: ThingKind) => text.strings.games["treasure-map"].things[kind]

export const whereText = (text: Text, clue: Clue): string => {
  const thing = thingNames(text, clue.thing)
  return fill(text.strings.games["treasure-map"].where[clue.relation], { of: thing.of, at: thing.at })
}

export const cellLabel = (text: Text, round: TreasureRound, index: number): string => {
  const { col, row } = cellOf(round.garden, index)
  const kind = round.garden.things[index] ?? null
  const place = fill(text.strings.games["treasure-map"].cell, { row: row + 1, col: col + 1 })
  return kind === null ? place : `${place}: ${thingNames(text, kind).name}`
}
