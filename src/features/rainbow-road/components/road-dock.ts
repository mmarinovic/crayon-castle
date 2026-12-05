import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { dockSides, hopsLeft, isHuman, sumOf } from "../../../engine/rainbow-road.ts"
import type { DockSides, RoadLevel } from "../../../engine/rainbow-road.ts"
import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { RainbowRoadMessage } from "../rainbow-road-message.ts"
import type { RainbowRoadModel } from "../rainbow-road-message.ts"
import { PlayerChip, playerIcon, tokenColor } from "./road-players.ts"
import { SpeakButton } from "./road-pick.ts"
import { Dice, Spinner } from "./road-spinner.ts"
import { playerName, turnPrompt } from "./road-words.ts"

const Config = AppConfig.rainbowRoad

export const roadDock = (level: RoadLevel): DockSides => dockSides(level.squares, Config.perLine, Config.dock)

export const Dock = (
  h: Html.H<RainbowRoadMessage>,
  model: RainbowRoadModel,
  level: RoadLevel,
  text: Text,
  speaker: boolean
) => {
  const strings = text.strings.games["rainbow-road"]
  const human = isHuman(model.mode, model.turn)
  const canThrow = model.phase === "playing" && model.stage === "spin" && human
  const position = model.positions[model.turn] ?? 0
  const left = hopsLeft(position, model.target)
  const shown = model.stage !== "spin" && model.stage !== "spinning" && model.roll.length > 0
  const dock = roadDock(level)
  const sum = sumOf(model.roll)
  const thrower =
    level.face === "spinner"
      ? Spinner(h, {
          faces: level.faces,
          angle: model.angle,
          spinMs: Config.spinMs,
          enabled: canThrow,
          glow: canThrow,
          label: strings.spinner,
          message: RainbowRoadMessage.ClickedSpinner()
        })
      : Dice(h, {
          dice: level.dice,
          face: level.face,
          roll: model.roll,
          rolling: model.stage === "spinning",
          rollKey: model.rolls,
          enabled: canThrow,
          glow: canThrow,
          label: strings.dice,
          message: RainbowRoadMessage.ClickedSpinner()
        })
  const hint =
    model.stage === "hop" && human
      ? `${plural(text, strings.hopsLeft, left)} · ${level.squares >= Config.jumpHintFrom ? strings.tapNextOrJump : strings.tapNext}`
      : model.stage === "spin" && human && model.mode === "duo"
        ? `${turnPrompt(text, model, level)} ${fill(strings.passTablet, { player: playerName(text, model.mode, model.turn) })}`
        : model.stage === "spin" || !human
          ? turnPrompt(text, model, level)
          : ""
  return h.div
    .class(
      "flex items-center gap-3 flex-none",
      "compact:gap-2",
      dock.wide ? "flex-col w-[250px] justify-center" : "flex-row flex-wrap justify-center",
      dock.tall
        ? "tall:flex-col tall:flex-nowrap tall:w-[172px] tall:justify-center"
        : "tall:w-auto tall:flex-row tall:flex-wrap tall:justify-center"
    )
    .children(
      h.div
        .class(
          "flex gap-2",
          dock.wide ? "flex-col" : "flex-row flex-wrap justify-center",
          dock.tall ? "tall:flex-col" : "tall:flex-row tall:flex-wrap tall:justify-center"
        )
        .children(
          model.positions.map((value, index) =>
            PlayerChip(h, {
              key: `player-${index}`,
              name: playerName(text, model.mode, index),
              color: tokenColor(model, index),
              icon: playerIcon(model.mode, index),
              position: Math.min(value, level.squares),
              current: model.phase === "playing" && model.turn === index
            })
          )
        ),
      thrower,
      h.div.class("flex flex-col items-center gap-1 min-w-[120px] text-center").children(
        h.p
          .class(
            "m-0 font-display leading-none transition-opacity duration-200",
            shown ? "opacity-100" : "opacity-0",
            model.roll.length > 1 ? "text-[1.7rem]" : "text-[2.6rem]"
          )
          .attr("aria-live", "polite")
          .children(
            shown ? (model.roll.length > 1 ? `${model.roll[0]} + ${model.roll[1]} = ${sum}` : String(sum)) : "0"
          ),
        h.div
          .class("flex items-center gap-1.5")
          .children(
            speaker && hint !== "" && SpeakButton(h, strings.speakAgain),
            h.p.class("m-0 text-[0.95rem] leading-tight text-ink/80 text-balance compact:text-[0.82rem]").children(hint)
          )
      )
    )
}
