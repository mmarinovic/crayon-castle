import { AppConfig } from "../../../config.ts"
import type { AgeBand } from "../../../domain/age-band.ts"
import { currentPrompt, roundChallenge, turnPlayer } from "../../../engine/squiggle-together.ts"
import type { SquigglePlayer } from "../../../engine/squiggle-together.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { Game } from "../squiggle-together-message.ts"
import type { SquiggleTogetherModel } from "../squiggle-together-message.ts"

const config = AppConfig.squiggleTogether

export const playerName = (text: Text, player: SquigglePlayer): string => text.strings.games[Game][player]

export const challengeText = (text: Text, model: SquiggleTogetherModel): string => {
  const strings = text.strings.games[Game]
  const things: Readonly<Record<string, string>> = strings.things
  return fill(strings.challenge, {
    things: roundChallenge(model.seed, config.challengeSeedOffset, config.challengeThings)
      .map((thing) => things[thing] ?? thing)
      .join(", ")
  })
}

export const lineFor = (text: Text, model: SquiggleTogetherModel, band: AgeBand): string => {
  const strings = text.strings.games[Game]
  const who = playerName(text, turnPlayer(model.phase, model.squiggler))
  switch (model.phase) {
    case "pick":
      return strings.modesLabel
    case "squiggle":
      return fill(strings.squiggleSay, { player: who })
    case "handover":
      return fill(strings.passSay, { player: who })
    case "picture": {
      const base = model.mode === "solo" ? strings.soloSay : strings.pictureSay
      return band === "7-8" ? `${base} ${challengeText(text, model)}` : base
    }
    case "talk":
      return strings.prompts[currentPrompt(model.asked, model.round, config.prompts)]
    case "finished":
      return strings.finishedTitle
  }
}

export const tipFor = (text: Text, band: AgeBand): string => {
  const strings = text.strings.games[Game]
  return band === "3-4" ? strings.tipLittle : band === "7-8" ? strings.tipBig : strings.tip
}
