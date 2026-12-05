import { AppConfig } from "../../../config.ts"
import { Crayons } from "../../../constants/palette.ts"
import { temperatureOf } from "../../../engine/warm-and-cool.ts"
import type { Text } from "../../../i18n/text.ts"

const config = AppConfig.warmAndCool

export const strings = (text: Text) => text.strings.games["warm-and-cool"]

export const crayonName = (text: Text, color: string): string => {
  const crayon = Crayons.find((candidate) => candidate.ink.toLowerCase() === color.toLowerCase())
  return crayon === undefined ? "" : text.strings.crayons[crayon.id]
}

export const temperatureLabel = (text: Text, color: string): string => {
  const temperature = temperatureOf(color, config.bounds)
  return temperature === "warm"
    ? strings(text).warmColor
    : temperature === "cool"
      ? strings(text).coolColor
      : strings(text).trickyColor
}
