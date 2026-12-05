import type { Html } from "@effect/ui/html"
import { placedCount } from "../../../engine/shape-mosaic.ts"
import { plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ActionRow, Badge, CardTitle, MosaicTip, Overlay, PlayCircle } from "../../../components/game-kit/mosaic-kit.ts"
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
  return h.div
    .class(
      "absolute z-20 flex flex-col items-center gap-2.5 p-4 border-3 border-ink rounded-4xl bg-card shadow-hard-6 motion-safe:animate-swirl right-2 top-1/2 -translate-y-1/2 w-[min(340px,40%)] tall:inset-x-2 tall:top-auto tall:bottom-1 tall:translate-y-0 tall:w-auto tall:p-3 tall:gap-2"
    )
    .attr("role", "status")
    .children(
      CardTitle(h, plural(text, strings.won, used, { design: designName(text, model.design) })),
      h.div
        .class("flex flex-wrap justify-center gap-2")
        .children(
          model.move === "up" && Badge(h, { icon: "steps", text: strings.levelUp, tone: "bg-mint" }),
          dealtLevel(model).tray === "bins" &&
            used <= slots.length &&
            Badge(h, { icon: "sticker", text: strings.fewest, tone: "bg-sun" })
        ),
      MosaicTip(h, { icon: "hand", text: strings.recolor }),
      ActionRow(h, {
        children: [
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
      }),
      model.notice !== null && h.p.class("m-0 text-center text-muted text-[0.9rem]").children(model.notice)
    )
}

export const FreeNotice = (h: Html.H<ShapeMosaicMessage>, notice: string) =>
  h.p
    .class(
      "absolute z-20 left-1/2 bottom-3 -translate-x-1/2 m-0 px-4 py-2 border-3 border-ink rounded-full bg-mint font-display text-[1.05rem] shadow-hard-3 whitespace-nowrap motion-safe:animate-swirl compact:text-[0.9rem]"
    )
    .attr("role", "status")
    .children(notice)
