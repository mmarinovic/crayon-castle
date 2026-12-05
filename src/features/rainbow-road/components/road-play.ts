import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { OrientedLayout } from "../../../components/oriented.ts"
import { BigButton } from "../../../components/game-kit/play-controls.ts"
import { AppConfig } from "../../../config.ts"
import { guideSquare, isHuman } from "../../../engine/rainbow-road.ts"
import type { RoadLevel } from "../../../engine/rainbow-road.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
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
  const title = wonLine(text, model.mode, model.winner)
  return h.div.class("absolute inset-0 z-10 grid place-items-center p-3 bg-ink/30 rounded-5xl").children(
    h.div
      .class(
        `flex flex-col items-center gap-3 w-[min(520px,100%)] max-h-full overflow-auto p-5 ${ui.popup} motion-safe:animate-swirl narrow:gap-2.5 narrow:p-4`
      )
      .attr("role", "status")
      .children(
        h.span
          .class(
            "grid place-items-center size-20 border-3 border-ink rounded-full shadow-hard-3 text-white narrow:size-16"
          )
          .style({ background: tokenColor(model, model.winner) })
          .children(Icon(h, "castle", "size-11 narrow:size-9")),
        h.div
          .class("flex items-center gap-2.5")
          .children(
            speaker && SpeakButton(h, strings.speakAgain),
            h.p
              .class("m-0 font-display text-[1.8rem] leading-tight text-center text-balance narrow:text-[1.4rem]")
              .children(title)
          ),
        h.p
          .class("m-0 text-[1.08rem] text-center text-balance narrow:text-[0.98rem]")
          .children(plural(text, strings.praise, model.hops, { top: level.squares })),
        model.change === "up" &&
          h.span
            .class(
              "inline-flex items-center gap-1.5 px-3 py-1 border-3 border-ink rounded-full bg-mint font-display text-[1.1rem] motion-safe:animate-bounce"
            )
            .children(Icon(h, "steps", "size-5"), strings.levelUp),
        h.div
          .class("flex items-center gap-3 w-full p-3 border-3 border-ink rounded-3xl bg-leaf narrow:p-2.5")
          .children(
            h.span
              .class("grid place-items-center flex-none size-12 border-3 border-ink rounded-full bg-card")
              .children(Icon(h, "home", "size-7")),
            h.span
              .class("flex flex-col gap-0.5 min-w-0")
              .children(
                h.span.class("font-display text-[1rem] leading-none text-muted").children(strings.awayTitle),
                h.span.class("text-[1rem] leading-snug narrow:text-[0.92rem]").children(away)
              )
          ),
        h.div.class("flex flex-wrap justify-center gap-2.5 narrow:gap-2").children(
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
        )
      )
  )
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
