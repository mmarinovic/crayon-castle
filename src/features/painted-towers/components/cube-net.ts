import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { BlockColors } from "../../../constants/painted-towers.ts"
import { netTree } from "../../../engine/painted-towers.ts"
import type { Block, NetCell, NetDirection, NetLink } from "../../../engine/painted-towers.ts"

const Hinge: Readonly<
  Record<NetDirection, { readonly place: string; readonly origin: string; readonly fold: (angle: number) => string }>
> = {
  east: { place: "left-full top-0", origin: "0% 50%", fold: (angle) => `rotateY(${-angle}deg)` },
  west: { place: "-left-full top-0", origin: "100% 50%", fold: (angle) => `rotateY(${angle}deg)` },
  north: { place: "left-0 -top-full", origin: "50% 100%", fold: (angle) => `rotateX(${-angle}deg)` },
  south: { place: "left-0 top-full", origin: "50% 0%", fold: (angle) => `rotateX(${angle}deg)` }
}

export interface CubeNetOptions<M> {
  readonly cells: ReadonlyArray<NetCell>
  readonly colors: ReadonlyArray<Block>
  readonly marked: number
  readonly answer: number | null
  readonly shake: number | null
  readonly fold: number
  readonly label: string
  readonly faceLabel: (block: Block) => string
  readonly onFace: ((index: number) => M) | null
}

const Face = <M>(
  h: Html.H<M>,
  options: CubeNetOptions<M>,
  links: ReadonlyArray<NetLink>,
  link: NetLink,
  root: { readonly left: string; readonly top: string } | null
): View.Content<M, never> => {
  const index = link.cell
  const block = options.colors[index] ?? "red"
  const hinge = link.direction === null ? null : Hinge[link.direction]
  const children = links.filter((other) => other.parent === index)
  const marked = index === options.marked
  const answer = index === options.answer
  const skin = h.button
    .key("skin")
    .class(
      "absolute inset-0 grid place-items-center border-[3px] border-ink rounded-lg transition-opacity duration-700 motion-reduce:transition-none",
      options.onFace !== null && "cursor-pointer active:brightness-110",
      options.fold > 60 && !marked && !answer && "opacity-85",
      options.shake === index && "motion-safe:animate-swirl"
    )
    .style({
      background: `linear-gradient(rgba(255,255,255,0.18), rgba(42,35,80,0.08)), ${BlockColors[block]}`
    })
    .attrs({ type: "button", "aria-label": options.faceLabel(block) })
    .disabled(options.onFace === null)
  const clickable = options.onFace === null ? skin : skin.on("click", options.onFace(index))
  return h.div
    .key(`face-${index}`)
    .class(
      "absolute size-(--face) [transform-style:preserve-3d] transition-transform duration-1000 ease-[cubic-bezier(0.3,0.8,0.3,1.1)] motion-reduce:transition-none",
      hinge?.place
    )
    .style({
      left: root?.left ?? "",
      top: root?.top ?? "",
      transformOrigin: hinge?.origin ?? "",
      transform: hinge?.fold(options.fold) ?? ""
    })
    .children(
      clickable.children(
        marked
          ? h.span
              .class(
                "grid place-items-center size-[62%] rounded-full bg-white border-3 border-ink motion-safe:animate-pulse"
              )
              .children(Icon(h, "sticker", "size-[70%]"))
          : answer
            ? h.span
                .class(
                  "grid place-items-center size-[62%] rounded-full bg-mint border-3 border-ink motion-safe:animate-swirl"
                )
                .children(Icon(h, "check", "size-[70%]"))
            : null
      ),
      ...children.map((child) => Face(h, options, links, child, null))
    )
}

export const CubeNet = <M>(h: Html.H<M>, options: CubeNetOptions<M>) => {
  const links = netTree(options.cells)
  const cols = options.cells.map((cell) => cell.col)
  const rows = options.cells.map((cell) => cell.row)
  const minCol = Math.min(...cols)
  const minRow = Math.min(...rows)
  const width = Math.max(...cols) - minCol + 1
  const height = Math.max(...rows) - minRow + 1
  const first = links[0]
  const start = options.cells[0] ?? { col: 0, row: 0 }
  const folded = options.fold > 60
  return h.div
    .key("net")
    .class("absolute inset-0 grid place-items-center [perspective:1400px]")
    .style({ "--face": `min(${(100 / (width + 1.4)).toFixed(2)}cqw, ${(100 / (height + 1.4)).toFixed(2)}cqh, 220px)` })
    .attrs({ role: "group", "aria-label": options.label })
    .children(
      h.div
        .class(
          "relative [transform-style:preserve-3d] transition-transform duration-1000 ease-out motion-reduce:transition-none"
        )
        .style({
          width: `calc(var(--face) * ${width})`,
          height: `calc(var(--face) * ${height})`,
          transform: folded
            ? `scale(1.45) rotateX(58deg) rotateZ(-28deg) translate(calc(var(--face) * ${(width / 2 - (start.col - minCol + 0.5)).toFixed(2)}), calc(var(--face) * ${(height / 2 - (start.row - minRow + 0.5)).toFixed(2)})) translateZ(calc(var(--face) * -0.5))`
            : options.fold > 0
              ? "rotateX(40deg) rotateZ(-12deg)"
              : "none"
        })
        .children(
          first === undefined
            ? null
            : Face(h, options, links, first, {
                left: `calc(var(--face) * ${start.col - minCol})`,
                top: `calc(var(--face) * ${start.row - minRow})`
              })
        )
    )
}
