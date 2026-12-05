import { LightNames, PuppetIds } from "../../../constants/shadow-puppets.ts"
import type { PuppetId } from "../../../constants/shadow-puppets.ts"
import type { Challenge } from "../../../engine/shadow-puppets.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { Game } from "../shadow-puppets-message.ts"

export const lightName = (text: Text, light: number): string =>
  text.strings.games[Game].colors[LightNames[light] ?? "white"]

export const puppetName = (text: Text, puppet: number): string =>
  text.strings.games[Game].puppets[(PuppetIds[puppet % PuppetIds.length] ?? "bunny") satisfies PuppetId]

export const askOf = (text: Text, challenge: Challenge): string => {
  const strings = text.strings.games[Game]
  switch (challenge.kind) {
    case "giant":
      return strings.askGiant
    case "tiny":
      return strings.askTiny
    case "side":
      return strings.askSide
    case "size":
      return strings.askSize
    case "match":
      return challenge.move === "all" ? strings.askMatchAll : strings.askMatch
    case "color":
      return strings.askColor
  }
}

export const explainOf = (text: Text, challenge: Challenge): string => {
  const strings = text.strings.games[Game]
  switch (challenge.kind) {
    case "giant":
      return strings.giantDone
    case "tiny":
      return strings.tinyDone
    case "side":
      return challenge.answer === "left" ? strings.sideLeft : strings.sideRight
    case "size":
      return challenge.answer === "bigger" ? strings.sizeBigger : strings.sizeSmaller
    case "match":
      return strings.matched
    case "color": {
      const answer = Number(challenge.answer)
      const blocked = challenge.lamps[challenge.blocked]?.light ?? 1
      return answer === 0
        ? strings.colorDark
        : fill(strings.colorWhy, { blocked: lightName(text, blocked), rest: lightName(text, answer) })
    }
  }
}

export const hintOf = (text: Text, challenge: Challenge): string => {
  const strings = text.strings.games[Game]
  return challenge.kind === "giant"
    ? strings.hintGiant
    : challenge.kind === "tiny"
      ? strings.hintTiny
      : strings.hintMatch
}
