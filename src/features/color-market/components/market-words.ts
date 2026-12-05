import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { currentAsk } from "../../../engine/color-market.ts"
import type { MarketRound } from "../../../engine/color-market.ts"

export const colorName = (text: Text, color: string): string => {
  const names: Readonly<Record<string, string>> = text.strings.games["color-market"].colors
  return names[color] ?? color
}

export const askLine = (text: Text, round: MarketRound, taken: ReadonlyArray<number>): string | null => {
  const ask = currentAsk(round, taken)
  return ask === null ? null : fill(text.strings.games["color-market"].find, { color: colorName(text, ask) })
}
