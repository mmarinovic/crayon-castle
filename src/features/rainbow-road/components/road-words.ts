import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { hopsLeft, isHuman, sumOf } from "../../../engine/rainbow-road.ts"
import type { RoadLevel } from "../../../engine/rainbow-road.ts"
import type { Mode, RainbowRoadModel } from "../rainbow-road-message.ts"

export const playerName = (text: Text, mode: Mode, index: number): string => {
  const strings = text.strings.games["rainbow-road"]
  return mode === "knight"
    ? index === 0
      ? strings.you
      : strings.knight
    : index === 0
      ? strings.player1
      : strings.player2
}

const throwPrompt = (text: Text, level: RoadLevel): string =>
  level.face === "spinner"
    ? text.strings.games["rainbow-road"].spinPrompt
    : text.strings.games["rainbow-road"].rollPrompt

export const turnPrompt = (text: Text, model: RainbowRoadModel, level: RoadLevel): string => {
  const strings = text.strings.games["rainbow-road"]
  if (!isHuman(model.mode, model.turn)) {
    return strings.knightTurn
  }
  if (model.mode === "knight") {
    return `${strings.yourTurn} ${throwPrompt(text, level)}`
  }
  return `${fill(strings.playerTurn, { player: playerName(text, model.mode, model.turn) })} ${throwPrompt(text, level)}`
}

const rollPrompt = (text: Text, roll: ReadonlyArray<number>): string => {
  const strings = text.strings.games["rainbow-road"]
  const sum = sumOf(roll)
  return roll.length > 1
    ? fill(strings.rolledTwo, { first: roll[0] ?? 0, second: roll[1] ?? 0, sum })
    : plural(text, strings.rolled, sum)
}

export const wonLine = (text: Text, mode: Mode, winner: number): string => {
  const strings = text.strings.games["rainbow-road"]
  return mode === "knight"
    ? winner === 0
      ? strings.wonYou
      : strings.wonKnight
    : fill(strings.wonPlayer, { player: playerName(text, mode, winner) })
}

export const currentPrompt = (model: RainbowRoadModel, level: RoadLevel, text: Text): string => {
  const strings = text.strings.games["rainbow-road"]
  if (model.phase === "pick") {
    return `${strings.pickTitle} ${strings.modeDuo}. ${strings.modeKnight}.`
  }
  if (model.phase === "done") {
    return `${wonLine(text, model.mode, model.winner)} ${plural(text, strings.praise, model.hops, { top: level.squares })}`
  }
  if (model.stage === "hop" || model.stage === "auto") {
    const position = model.positions[model.turn] ?? 0
    return position > 0
      ? `${position}. ${plural(text, strings.hopsLeft, hopsLeft(position, model.target))}. ${rollPrompt(text, model.roll)}`
      : rollPrompt(text, model.roll)
  }
  return turnPrompt(text, model, level)
}
