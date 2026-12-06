import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { FinishCard } from "../../../components/game-kit/finish-card.ts"
import { CardTitle, MosaicTip, Overlay, PlayCircle } from "../../../components/game-kit/mosaic-kit.ts"
import { BigButton } from "../../../components/game-kit/play-controls.ts"
import { CopyCatMosaicMessage } from "../copy-cat-mosaic-message.ts"
import type { CopyCatMosaicModel } from "../copy-cat-mosaic-message.ts"
import { wonText } from "./copy-prompt.ts"

const Game = "copy-cat-mosaic" as const
const config = AppConfig.copyCatMosaic

export const CopyReadyCard = (h: Html.H<CopyCatMosaicMessage>, text: Text) => {
  const strings = text.strings.games[Game]
  return Overlay(h, {
    children: [
      PlayCircle(h, { label: strings.play, message: CopyCatMosaicMessage.ClickedPlay() }),
      CardTitle(h, strings.play),
      MosaicTip(h, { icon: "eye", text: strings.intro }),
      MosaicTip(h, { icon: "players", text: strings.tip, tone: "bg-lilac" }),
      BigButton(h, { icon: "players", label: strings.together, message: CopyCatMosaicMessage.ClickedTogether() })
    ]
  })
}

export const CopyDoneCard = (h: Html.H<CopyCatMosaicMessage>, model: CopyCatMosaicModel, text: Text) => {
  const strings = text.strings.games[Game]
  const sessionDone = !model.together && model.rounds > 0 && model.rounds % config.roundsPerSession === 0
  return FinishCard(h, {
    look: "bottom",
    title: sessionDone ? fill(strings.sessionDone, { count: config.roundsPerSession }) : wonText(model, text),
    levelUp: model.move === "up" && !model.together ? strings.levelUp : null,
    actions: model.together
      ? [
          BigButton(h, {
            icon: "players",
            label: strings.together,
            message: CopyCatMosaicMessage.ClickedTogether(),
            tone: "primary"
          }),
          BigButton(h, { icon: "person", label: strings.solo, message: CopyCatMosaicMessage.ClickedSolo() })
        ]
      : [
          BigButton(h, {
            icon: "grid",
            label: strings.next,
            message: CopyCatMosaicMessage.ClickedNext(),
            tone: "primary"
          }),
          BigButton(h, {
            icon: "check",
            label: text.strings.ui.done,
            message: CopyCatMosaicMessage.ClickedBack(),
            tone: "done"
          })
        ]
  })
}
