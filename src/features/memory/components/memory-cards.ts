import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { MemoryPlayerColors } from "../../../constants/puzzle-games.ts"
import { Stickers } from "../../../constants/stickers.ts"
import { isFaceUp, isMatched } from "../../../engine/memory.ts"
import type { MemoryGame } from "../../../engine/memory.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { MemoryMessage } from "../memory-message.ts"
import type { MemoryFace } from "../memory-message.ts"

const Layouts = {
  6: "grid-cols-3 w-[min(100cqw,calc(100cqh*1.4))] tall:grid-cols-2 tall:w-[min(100cqw,calc(100cqh*0.62))]",
  8: "grid-cols-4 w-[min(100cqw,calc(100cqh*1.9))] tall:grid-cols-2 tall:w-[min(100cqw,calc(100cqh*0.47))]",
  12: "grid-cols-4 w-[min(100cqw,calc(100cqh*1.25))] tall:grid-cols-3 tall:w-[min(100cqw,calc(100cqh*0.7))]",
  16: "grid-cols-4 w-[min(100cqw,calc(100cqh*0.94))]"
} as const

const layoutFor = (cards: number): string =>
  cards <= 6 ? Layouts[6] : cards <= 8 ? Layouts[8] : cards <= 12 ? Layouts[12] : Layouts[16]

const faceImage = (face: MemoryFace): string =>
  face._tag === "Sticker" ? (Stickers.find((sticker) => sticker.id === face.id)?.url ?? "") : face.image

export const CardsIcon = (h: Html.H<MemoryMessage>, count: number) =>
  h.span
    .class("grid grid-cols-4 gap-0.5 w-10")
    .attr("aria-hidden", "true")
    .children(
      Array.from({ length: count }, (_, index) =>
        h.span.key(String(index)).class("block h-2.5 rounded-[3px] border-2 border-ink bg-grape")
      )
    )

export const CardBack = (h: Html.H<MemoryMessage>) =>
  h.span
    .class(
      "absolute inset-0 grid place-items-center rounded-[inherit] border-3 border-ink bg-grape bg-[radial-gradient(var(--color-baby)_1.5px,transparent_2px)] bg-size-[14px_14px] backface-hidden"
    )
    .children(
      h.span
        .class("grid place-items-center size-[52%] rounded-full border-3 border-ink bg-sun text-ink")
        .children(Icon(h, "castle", "size-[62%]"))
    )

const CardFace = (h: Html.H<MemoryMessage>, face: MemoryFace | null, owner: number | null, players: number) =>
  h.span
    .class(
      "absolute inset-0 overflow-hidden rounded-[inherit] border-3 border-ink rotate-y-180 backface-hidden",
      face?._tag === "Sticker" ? "grid place-items-center bg-cream p-[14%]" : "bg-white"
    )
    .style(owner !== null && players > 1 ? { borderColor: MemoryPlayerColors[owner] ?? "" } : {})
    .children(
      h.img
        .class(face?._tag === "Sticker" ? "size-full object-contain" : "size-full object-cover")
        .attrs({ src: face === null ? "" : faceImage(face), alt: "", draggable: "false" })
    )

const Card = (
  h: Html.H<MemoryMessage>,
  game: MemoryGame<number>,
  art: ReadonlyArray<MemoryFace>,
  index: number,
  text: Text
) => {
  const face = art[game.faces[index] ?? -1] ?? null
  const up = isFaceUp(game, index)
  const matched = isMatched(game, index)
  const owner = game.owners[index] ?? null
  return h.button
    .key(`${index}`)
    .class(
      "relative aspect-square rounded-[14%] perspective-[900px] transition-transform duration-150 active:scale-95 motion-reduce:transition-none",
      matched && "motion-safe:animate-swirl"
    )
    .attrs({
      type: "button",
      "aria-label": fill(text.strings.games["memory"].hiddenCard, { number: index + 1 }),
      "aria-pressed": String(up)
    })
    .on("click", MemoryMessage.ClickedCard({ index }))
    .children(
      h.span
        .class(
          "absolute inset-0 rounded-[inherit] shadow-hard transform-3d transition-transform duration-500 ease-out motion-reduce:transition-none",
          up && "rotate-y-180"
        )
        .children(CardBack(h), CardFace(h, face, owner, game.players))
    )
}

export const CardGrid = (
  h: Html.H<MemoryMessage>,
  game: MemoryGame<number>,
  art: ReadonlyArray<MemoryFace>,
  text: Text
) =>
  h.div
    .class("grid gap-[2.2cqmin] p-1", layoutFor(game.faces.length))
    .children(game.faces.map((_, index) => Card(h, game, art, index, text)))
