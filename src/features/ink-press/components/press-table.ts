import { Mount } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { InkPlate } from "../../../constants/ink-press.ts"
import { slotPoses, targetPrint } from "../../../engine/ink-press.ts"
import type { PlateSlot, Pose } from "../../../engine/ink-press.ts"
import type { Text } from "../../../i18n/text.ts"
import { TrackPlateDrag } from "../../../board/gestures/plate-drag.ts"
import { InkPressMessage } from "../ink-press-message.ts"
import type { Playing } from "../ink-press-message.ts"
import { PlateRack, PressBed, PrintArt } from "./press-bed.ts"

const Game = "ink-press" as const

const TargetCard = (h: Html.H<InkPressMessage>, grid: number, plates: ReadonlyArray<InkPlate>, text: Text) =>
  h.figure
    .class(
      "m-0 relative flex-none p-2 border-3 border-ink rounded-4xl bg-card shadow-hard-3 w-full tall:w-[104px] tall:p-1.5 tall:rounded-2xl"
    )
    .children(
      h.div
        .class("aspect-square overflow-hidden rounded-xl border-2 border-line")
        .children(PrintArt(h, { grid, plates, poses: targetPrint(plates) }, text.strings.games[Game].target)),
      h.figcaption
        .class("pt-1.5 text-center font-display text-[0.95rem] leading-tight tall:text-[0.75rem] tall:pt-1")
        .children(text.strings.games[Game].target),
      h.span
        .class(
          "absolute -top-3 -left-3 grid place-items-center size-10 border-3 border-ink rounded-full bg-sun shadow-hard-2 tall:size-8 tall:-top-2.5 tall:-left-2.5"
        )
        .attr("aria-hidden", "true")
        .children(Icon(h, "eye", "size-5 tall:size-4"))
    )

export interface PressTableOptions {
  readonly grid: number
  readonly playing: Playing
  readonly plates: ReadonlyArray<InkPlate>
  readonly slots: ReadonlyArray<PlateSlot>
  readonly shown: ReadonlyArray<Pose | null>
  readonly dragging: number | null
  readonly guides: ReadonlyArray<number>
  readonly hint: number | null
  readonly printed: boolean
  readonly rolling: boolean
  readonly matched: boolean
}

export const PressTable = (h: Html.H<InkPressMessage>, options: PressTableOptions, text: Text) => {
  const strings = text.strings.games[Game]
  const { grid, playing, plates, slots, printed } = options
  return h.div
    .key(`table-${playing.level}-${playing.round}`)
    .class(
      "flex-1 min-h-0 flex gap-4 touch-none select-none motion-safe:animate-swirl tall:flex-col tall:gap-3",
      printed ? "tall:justify-start" : "tall:justify-center"
    )
    .onMount(
      TrackPlateDrag({ table: `${playing.level}-${playing.round}`, grid }).pipe(
        Mount.map((gesture) =>
          gesture._tag === "Pressed"
            ? InkPressMessage.PressedPlate({ index: gesture.index, x: gesture.x, y: gesture.y })
            : gesture._tag === "Dragged"
              ? InkPressMessage.DraggedPlate({ x: gesture.x, y: gesture.y })
              : InkPressMessage.ReleasedPlate({ x: gesture.x, y: gesture.y, moved: gesture.moved })
        )
      )
    )
    .children(
      h.div
        .class(
          "flex-none flex flex-col gap-3 w-[188px] tall:w-full tall:flex-row tall:items-stretch",
          printed && "tall:hidden"
        )
        .children(
          TargetCard(h, grid, plates, text),
          PlateRack(
            h,
            {
              plates,
              poses: slotPoses(slots),
              turns: slots.map((slot) => slot.turn),
              dragging: options.dragging,
              hint: options.hint,
              label: strings.rack,
              onKey: (index) => InkPressMessage.PickedRackPlate({ index })
            },
            text
          )
        ),
      h.div
        .class(
          "relative flex-1 min-h-0 min-w-0 grid place-items-center @container-size tall:grow-0 tall:shrink tall:basis-[calc(100vw-2*var(--gutter-left))]"
        )
        .children(
          PressBed(h, {
            grid,
            plates,
            poses: slotPoses(slots),
            shown: options.shown,
            dragging: options.dragging,
            guides: options.guides,
            strongGuide: options.hint,
            printed,
            rolling: options.rolling,
            ready: options.matched,
            label: strings.bed
          })
        )
    )
}
