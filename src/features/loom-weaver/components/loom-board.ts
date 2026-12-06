import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { LoomThreads, LoomWood, UnknownThreadInk } from "../../../constants/loom-weaver.ts"
import { rowStarts, shownColor } from "../../../engine/loom-weaver.ts"
import type { LoomRound } from "../../../engine/loom-weaver.ts"
import { animate } from "../../../components/game-kit/motion.ts"
import { Ink } from "../../../constants/brand.ts"

export const inkOf = (color: string): string =>
  LoomThreads.find((thread) => thread.id === color)?.ink ?? UnknownThreadInk

export const weave =
  "repeating-linear-gradient(90deg, rgba(255,255,255,0.22) 0 2px, transparent 2px 7px), repeating-linear-gradient(0deg, rgba(0,0,0,0.10) 0 2px, transparent 2px 7px)"

export interface LoomBoardOptions<M> {
  readonly round: LoomRound
  readonly placed: ReadonlyArray<string | null>
  readonly active: number | null
  readonly woven: boolean
  readonly plays: number
  readonly lastPlaced: number | null
  readonly nopes: number
  readonly gap: number
  readonly onSlot: (slot: number) => M
  readonly label: string
  readonly referenceLabel: string
  readonly yoursLabel: string
  readonly slotLabel: (slot: number, color: string | null) => string
}

const threadShape = "aspect-square tall:aspect-[3/4] tall:rounded-[18%]"

const tileFrame = "relative block w-full rounded-[22%] border-3 border-ink compact:border-2"

const Woven = <M>(h: Html.H<M>) =>
  h.span
    .class("absolute inset-0 rounded-[19%] pointer-events-none")
    .style({ backgroundImage: weave })
    .children(h.span.class("absolute inset-x-[14%] top-[9%] h-[14%] rounded-full bg-white/35"))

const ReferenceTile = <M>(h: Html.H<M>, color: string, index: number, plays: number, gap: number) => {
  const tile = h.span
    .key(`ref-${index}-${plays}`)
    .class(tileFrame, threadShape, "shadow-hard-2 overflow-hidden")
    .style({ background: inkOf(color), gridColumn: String(index + 1), gridRow: "1" })
  return (plays > 0 ? tile.onMount(animate("hop", index * gap)) : tile).children(Woven(h))
}

const motionFor = <M>(options: LoomBoardOptions<M>, slot: number, order: number) =>
  slot === options.lastPlaced ? animate("snap") : options.plays > 0 ? animate("hop", order * options.gap) : null

const SlotTile = <M>(
  h: Html.H<M>,
  options: LoomBoardOptions<M>,
  slot: number,
  order: number,
  column: number,
  row: number
) => {
  const color = shownColor(options.round, options.placed, slot)
  const active = color === null && options.active === slot && !options.woven
  const motion = active && options.nopes > 0 ? animate("nope") : color === null ? null : motionFor(options, slot, order)
  const button = h.button
    .key(`slot-${slot}-${color ?? "open"}-${options.plays}-${active ? options.nopes : 0}`)
    .class(
      tileFrame,
      options.round.kind === "matrix" ? "aspect-square" : threadShape,
      "overflow-visible transition-transform duration-150 active:scale-95 motion-reduce:transition-none",
      color === null
        ? "border-dashed shadow-none"
        : "shadow-hard-2 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0",
      active && "border-solid outline-4 outline-offset-2 outline-sun scale-105"
    )
    .style({
      background: color === null ? LoomWood.empty : inkOf(color),
      gridColumn: String(column),
      gridRow: String(row)
    })
    .attrs({
      type: "button",
      "aria-label": options.slotLabel(slot, color),
      "aria-current": active ? "true" : undefined
    })
    .on("click", options.onSlot(slot))
  const shaped = motion === null ? button : button.onMount(motion)
  return shaped.children(
    color === null
      ? h.span.class(
          "absolute left-1/2 top-1/2 -translate-1/2 rounded-full",
          active ? "size-[34%] bg-sun border-2 border-ink motion-safe:animate-ping" : "size-[18%] bg-ink/15"
        )
      : Woven(h),
    active &&
      h.span.class("absolute left-1/2 top-1/2 -translate-1/2 size-[22%] rounded-full bg-sun border-2 border-ink")
  )
}

const Shuttle = <M>(h: Html.H<M>, plays: number, duration: number) => {
  const shuttle = h.span
    .key(`shuttle-${plays}`)
    .class("absolute -top-4 left-0 z-10 -translate-x-1/2 opacity-0 pointer-events-none compact:-top-3.5")
    .attr("aria-hidden", "true")
  return (plays > 0 ? shuttle.onMount(animate("glide", 0, duration)) : shuttle).children(
    h.svg
      .attrs({ viewBox: "0 0 64 22", "aria-hidden": "true" })
      .class("w-16 h-auto drop-shadow-[2px_2px_0_var(--color-ink)] compact:w-12")
      .children(
        h.path.attrs({
          d: "M2 11 C14 1 50 1 62 11 C50 21 14 21 2 11 Z",
          fill: LoomWood.frame,
          stroke: Ink,
          "stroke-width": "2.5",
          "stroke-linejoin": "round"
        }),
        h.rect.attrs({
          x: "22",
          y: "8",
          width: "20",
          height: "6",
          rx: "3",
          fill: LoomWood.string,
          stroke: Ink,
          "stroke-width": "1.5"
        })
      )
  )
}

export const LoomBoard = <M>(h: Html.H<M>, options: LoomBoardOptions<M>) => {
  const round = options.round
  const translate = round.kind === "translate"
  const columns = Math.max(...round.rows)
  const starts = rowStarts(round.rows)
  const offset = translate ? 2 : 0
  const totalRows = round.rows.length + offset
  const notes = round.answer.length + (translate ? round.reference.length : 0)
  const big = round.kind === "matrix" ? 260 : 220
  const ratio = columns / (totalRows + (translate ? 0.4 : 0))
  return h.div.class("relative flex-1 min-h-0 min-w-0 w-full grid place-items-center @container-size").children(
    h.div
      .key(`loom-${round.answer.join("")}-${round.given.join("")}`)
      .class(
        "relative p-[clamp(10px,2.6cqmin,24px)] pt-[clamp(18px,3.4cqmin,30px)] border-[6px] rounded-5xl shadow-hard-6 outline-3 outline-ink compact:shadow-hard-3 compact:border-4 compact:rounded-4xl"
      )
      .style({
        width: `min(calc(100cqw - 16px), ${columns * big}px, calc((100cqh - 56px) * ${ratio.toFixed(3)}))`,
        background: `repeating-linear-gradient(90deg, transparent 0 22px, rgba(201,138,75,0.28) 22px 24px), ${LoomWood.cloth}`,
        borderColor: LoomWood.frame
      })
      .onMount(animate("rise"))
      .attrs({ role: "group", "aria-label": options.label })
      .children(
        Shuttle(h, options.plays, notes * options.gap + 200),
        h.div
          .class("grid gap-[clamp(4px,1.4cqmin,12px)]")
          .style({ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` })
          .children(
            translate &&
              round.reference.map((color, index) => ReferenceTile(h, color, index, options.plays, options.gap)),
            translate &&
              h.span
                .key("arrow")
                .class("flex items-center justify-center gap-2 text-ink/70 py-0.5")
                .style({ gridColumn: `1 / span ${columns}`, gridRow: "2" })
                .attr("aria-hidden", "true")
                .children(Icon(h, "eye", "size-5"), Icon(h, "back", "size-6 -rotate-90"), Icon(h, "loom", "size-5")),
            translate &&
              h.span.key("labels").class("sr-only").children(`${options.referenceLabel}. ${options.yoursLabel}.`),
            round.rows.flatMap((length, row) =>
              Array.from({ length }, (_, index) => {
                const slot = (starts[row] ?? 0) + index
                const order = (translate ? round.reference.length : 0) + slot
                return SlotTile(h, options, slot, order, index + 1, row + 1 + offset)
              })
            )
          )
      )
  )
}
