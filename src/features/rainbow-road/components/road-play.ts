import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { OrientedLayout } from "../../../components/oriented.ts"
import { BigButton } from "../../../components/game-kit/play-controls.ts"
import { FinishCard, FinishNote } from "../../../components/game-kit/finish-card.ts"
import { AppConfig } from "../../../config.ts"
import { guideSquare, isHuman } from "../../../engine/rainbow-road.ts"
import type { RoadLevel } from "../../../engine/rainbow-road.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { RainbowRoadMessage } from "../rainbow-road-message.ts"
import type { RainbowRoadModel } from "../rainbow-road-message.ts"
import { Dock, roadDock } from "./road-dock.ts"
import { RoadBoard } from "./road-board.ts"
import { playerIcon, tokenColor } from "./road-players.ts"
import { SpeakButton } from "./road-pick.ts"
import { currentPrompt, wonLine } from "./road-words.ts"

const Config = AppConfig.rainbowRoad

const glowSquare = (model: RainbowRoadModel, level: number): number | null =>
  model.phase !== "playing" || model.stage !== "hop" || !isHuman(model.mode, model.turn)
    ? null
    : guideSquare(model.positions[model.turn] ?? 0, level, model.glow, Config.glowNextUpTo)

const DoneCard = (
  h: Html.H<RainbowRoadMessage>,
  model: RainbowRoadModel,
  level: RoadLevel,
  text: Text,
  speaker: boolean
) => {
  const strings = text.strings.games["rainbow-road"]
  const away = [strings.away1, strings.away2, strings.away3][model.away] ?? strings.away1
  return FinishCard(h, {
    look: "board",
    backdrop: "z-10 bg-ink/30 rounded-5xl",
    title: wonLine(text, model.mode, model.winner),
    aside: [speaker && SpeakButton(h, strings.speakAgain)],
    detail: plural(text, strings.praise, model.hops, { top: level.squares }),
    levelUp: model.change === "up" ? strings.levelUp : null,
    art: [
      h.span
        .class(
          "grid place-items-center size-20 border-3 border-ink rounded-full shadow-hard-3 text-white narrow:size-16"
        )
        .style({ background: tokenColor(model, model.winner) })
        .children(Icon(h, "castle", "size-11 narrow:size-9"))
    ],
    extra: [FinishNote(h, { icon: "home", title: strings.awayTitle, text: away })],
    actions: [
      BigButton(h, {
        icon: "play",
        label: strings.playAgain,
        message: RainbowRoadMessage.ClickedPlayAgain(),
        tone: "primary"
      }),
      BigButton(h, {
        icon: "players",
        label: strings.newPlayers,
        message: RainbowRoadMessage.ClickedNewPlayers()
      }),
      BigButton(h, {
        icon: "check",
        label: text.strings.ui.done,
        message: RainbowRoadMessage.ClickedBack(),
        tone: "done"
      })
    ]
  })
}

export const PlayArea = (
  h: Html.H<RainbowRoadMessage>,
  model: RainbowRoadModel,
  levelNumber: number,
  level: RoadLevel,
  text: Text,
  speaker: boolean
) => {
  const strings = text.strings.games["rainbow-road"]
  const dock = roadDock(level)
  const active = model.phase === "playing" && model.stage === "hop" && isHuman(model.mode, model.turn)
  const tokens = model.positions.map((position, index) => ({
    color: tokenColor(model, index),
    icon: playerIcon(model.mode, index),
    position,
    current: model.phase === "playing" && model.turn === index
  }))
  const board = (layout: "wide" | "tall") =>
    RoadBoard(h, {
      layout,
      level,
      perLine: Config.perLine,
      paint: model.paint,
      tokens,
      glow: glowSquare(model, levelNumber),
      missed: model.missed,
      missKey: model.missKey,
      active,
      label: `${text.strings.apps["rainbow-road"].name}. ${currentPrompt(model, level, text)}`,
      squareLabel: (square) => fill(strings.square, { number: square }),
      castleLabel: strings.castle,
      onSquare: (square) => RainbowRoadMessage.ClickedSquare({ square })
    })
  return h.div
    .class(
      "relative flex h-full min-h-0 gap-3 compact:gap-2",
      dock.wide ? "flex-row" : "flex-col",
      dock.tall ? "tall:flex-row" : "tall:flex-col"
    )
    .attrs({
      "data-stage": model.stage,
      "data-turn": String(model.turn),
      "data-next": String((model.positions[model.turn] ?? 0) + 1),
      "data-target": String(model.target)
    })
    .children(
      h.div
        .class("relative flex-1 min-h-0 min-w-0 grid place-items-center @container-size")
        .children(OrientedLayout(h, board("wide"), board("tall"))),
      Dock(h, model, level, text, speaker),
      model.phase === "done" && DoneCard(h, model, level, text, speaker)
    )
}
