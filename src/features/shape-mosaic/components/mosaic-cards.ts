import type { Html } from "@effect/ui/html"
import { placedCount } from "../../../engine/shape-mosaic.ts"
import { plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { FinishCard } from "../../../components/game-kit/finish-card.ts"
import { Badge, CardTitle, MosaicTip, Overlay, PlayCircle } from "../../../components/game-kit/mosaic-kit.ts"
import { BigButton } from "../../../components/game-kit/play-controls.ts"
import { ShapeMosaicMessage } from "../shape-mosaic-message.ts"
import type { ShapeMosaicModel } from "../shape-mosaic-message.ts"
import { dealtLevel, designName, slotsFor } from "./mosaic-board.ts"

const Game = "shape-mosaic" as const

export const MosaicReadyCard = (h: Html.H<ShapeMosaicMessage>, text: Text) => {
  const strings = text.strings.games[Game]
  return Overlay(h, {
    children: [
      PlayCircle(h, { label: strings.play, message: ShapeMosaicMessage.ClickedPlay() }),
      CardTitle(h, strings.play),
      MosaicTip(h, { icon: "shapes", text: strings.intro }),
      MosaicTip(h, { icon: "players", text: strings.together, tone: "bg-lilac" }),
      BigButton(h, { icon: "pen", label: strings.makeOwn, message: ShapeMosaicMessage.ClickedFree() })
    ]
  })
}

export const MosaicDoneCard = (h: Html.H<ShapeMosaicMessage>, model: ShapeMosaicModel, text: Text) => {
  const strings = text.strings.games[Game]
  const used = placedCount(model.pieces)
  const slots = slotsFor(model.design)
  return FinishCard(h, {
    look: "side",
    title: plural(text, strings.won, used, { design: designName(text, model.design) }),
    detail: model.notice,
    levelUp: model.move === "up" ? strings.levelUp : null,
    extra: [
      dealtLevel(model).tray === "bins" &&
        used <= slots.length &&
        Badge(h, { icon: "sticker", text: strings.fewest, tone: "bg-sun" }),
      MosaicTip(h, { icon: "hand", text: strings.recolor })
    ],
    actions: [
      BigButton(h, {
        icon: "shapes",
        label: strings.next,
        message: ShapeMosaicMessage.ClickedNext(),
        tone: "primary"
      }),
      BigButton(h, { icon: "gallery", label: strings.save, message: ShapeMosaicMessage.ClickedSave() }),
      BigButton(h, {
        icon: "check",
        label: text.strings.ui.done,
        message: ShapeMosaicMessage.ClickedBack(),
        tone: "done"
      })
    ]
  })
}

export const FreeNotice = (h: Html.H<ShapeMosaicMessage>, notice: string) =>
  h.p
    .class(
      "absolute z-20 left-1/2 bottom-3 -translate-x-1/2 m-0 px-4 py-2 border-3 border-ink rounded-full bg-mint font-display text-[1.05rem] shadow-hard-3 whitespace-nowrap motion-safe:animate-swirl compact:text-[0.9rem]"
    )
    .attr("role", "status")
    .children(notice)
