import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { AppConfig } from "../../../config.ts"
import { Ink } from "../../../constants/brand.ts"
import { WheelColors } from "../../../constants/color-wheel.ts"
import { PaintCorners } from "../../../constants/palette.ts"
import { wedgeCenter, wedgePath, wheelColor, WheelSlots } from "../../../engine/color-wheel.ts"
import type { WheelColorId } from "../../../engine/color-wheel.ts"
import { animate } from "../../../components/game-kit/motion.ts"
import { starPath } from "../../../components/game-kit/star-path.ts"

const geometry = AppConfig.colorWheel.geometry
const size = geometry.center * 2

export interface WheelState {
  readonly placed: ReadonlyArray<WheelColorId>
  readonly targets: ReadonlyArray<WheelColorId>
  readonly fresh: WheelColorId | null
  readonly hint: WheelColorId | null
  readonly wrong: WheelColorId | null
  readonly wiggles: number
  readonly sparkles: ReadonlyArray<WheelColorId>
  readonly sparkleKey: number
  readonly link: readonly [WheelColorId, WheelColorId] | null
  readonly asked: WheelColorId | null
  readonly tappable: boolean
}

const sparkleOffsets = [
  { dx: 0, dy: 0, radius: 22, delay: "0ms" },
  { dx: -26, dy: -18, radius: 11, delay: "120ms" },
  { dx: 24, dy: 20, radius: 13, delay: "220ms" },
  { dx: 22, dy: -24, radius: 9, delay: "320ms" }
] as const

const Sparkles = <M>(h: Html.H<M>, id: WheelColorId, key: number) => {
  const center = wedgeCenter(WheelSlots.find((slot) => slot.id === id)?.index ?? 0, geometry)
  return h.g
    .key(`sparkle-${id}-${key}`)
    .class("pointer-events-none motion-reduce:hidden")
    .children(
      sparkleOffsets.map((offset, index) =>
        h.path
          .key(String(index))
          .class("[transform-box:fill-box] origin-center animate-reveal-star")
          .style({ animationDelay: offset.delay })
          .attrs({
            d: starPath(center.x + offset.dx, center.y + offset.dy, offset.radius),
            fill: WheelColors.sparkle,
            stroke: Ink,
            "stroke-width": "2.5",
            "stroke-linejoin": "round"
          })
      )
    )
}

const Wedge = <M>(
  h: Html.H<M>,
  state: WheelState,
  id: WheelColorId,
  index: number,
  onTap: (id: WheelColorId) => M,
  label: string
) => {
  const placed = state.placed.includes(id)
  const target = !placed && state.targets.includes(id)
  const color = wheelColor(id, PaintCorners)
  const d = wedgePath(index, geometry)
  const wrong = state.wrong === id
  const hinted = state.hint === id
  const motion = placed && state.fresh === id ? "pop" : wrong ? "wobble" : null
  const group = h.g
    .key(`${id}-${placed ? "on" : target ? "slot" : "off"}-${wrong ? state.wiggles : 0}`)
    .class("[transform-box:fill-box] origin-center", (placed || target || state.tappable) && "cursor-pointer")
    .attrs({ role: "button", "aria-label": label })
    .attr("data-drop-id", target ? id : undefined)
    .on("click", onTap(id))
  const shaped = motion === null ? group : group.onMount(animate(motion))
  return shaped.children(
    placed
      ? h.path.attrs({ d, fill: color, stroke: Ink, "stroke-width": "3.5", "stroke-linejoin": "round" })
      : target
        ? h.path
            .class(
              "[fill-opacity:0.26] transition-[fill-opacity] duration-150 group-data-drop-over:[fill-opacity:0.6] in-data-drop-over:[fill-opacity:0.6]"
            )
            .attrs({
              d,
              fill: color,
              stroke: Ink,
              "stroke-width": "3",
              "stroke-dasharray": "9 7",
              "stroke-linejoin": "round"
            })
        : h.path.attrs({
            d,
            fill: WheelColors.empty,
            stroke: Ink,
            "stroke-opacity": "0.22",
            "stroke-width": "2.5",
            "stroke-dasharray": "6 8",
            "stroke-linejoin": "round"
          }),
    hinted &&
      h.path
        .class("pointer-events-none motion-safe:animate-pulse")
        .attrs({ d, fill: "none", stroke: WheelColors.sparkle, "stroke-width": "9", "stroke-linejoin": "round" })
  )
}

export const WheelArt = <M>(
  h: Html.H<M>,
  filled: ReadonlyArray<WheelColorId>,
  link: readonly [WheelColorId, WheelColorId] | null
) =>
  h.svg
    .class("size-[88%]")
    .attrs({ viewBox: `0 0 ${size} ${size}`, "aria-hidden": "true" })
    .children(
      h.circle.attrs({
        cx: String(geometry.center),
        cy: String(geometry.center),
        r: String(geometry.outer + 5),
        fill: WheelColors.empty,
        stroke: Ink,
        "stroke-width": "6"
      }),
      WheelSlots.map((slot) =>
        h.path.key(slot.id).attrs({
          d: wedgePath(slot.index, geometry),
          fill: filled.includes(slot.id) ? wheelColor(slot.id, PaintCorners) : WheelColors.empty,
          stroke: Ink,
          "stroke-opacity": filled.includes(slot.id) ? "1" : "0.25",
          "stroke-width": "5",
          "stroke-linejoin": "round"
        })
      ),
      link !== null && LinkLine(h, link, "12"),
      h.circle.attrs({
        cx: String(geometry.center),
        cy: String(geometry.center),
        r: String(geometry.inner - 10),
        fill: WheelColors.hub,
        stroke: Ink,
        "stroke-width": "6"
      })
    )

const AskedMark = <M>(h: Html.H<M>, id: WheelColorId) => {
  const index = WheelSlots.find((slot) => slot.id === id)?.index ?? 0
  const center = wedgeCenter(index, geometry)
  return h.g
    .key(`asked-${id}`)
    .class("pointer-events-none")
    .children(
      h.path.attrs({
        d: wedgePath(index, geometry),
        fill: "none",
        stroke: Ink,
        "stroke-width": "9",
        "stroke-linejoin": "round"
      }),
      h.circle.attrs({
        cx: String(center.x),
        cy: String(center.y),
        r: "15",
        fill: WheelColors.sparkleEdge,
        stroke: Ink,
        "stroke-width": "4"
      })
    )
}

const LinkLine = <M>(h: Html.H<M>, link: readonly [WheelColorId, WheelColorId], width: string) => {
  const [one, two] = link.map((id) => wedgeCenter(WheelSlots.find((slot) => slot.id === id)?.index ?? 0, geometry))
  return h.g.class("pointer-events-none").children(
    h.line.attrs({
      x1: String(one?.x ?? 0),
      y1: String(one?.y ?? 0),
      x2: String(two?.x ?? 0),
      y2: String(two?.y ?? 0),
      stroke: Ink,
      "stroke-width": String(Number(width) + 6),
      "stroke-linecap": "round"
    }),
    h.line.attrs({
      x1: String(one?.x ?? 0),
      y1: String(one?.y ?? 0),
      x2: String(two?.x ?? 0),
      y2: String(two?.y ?? 0),
      stroke: WheelColors.sparkle,
      "stroke-width": width,
      "stroke-linecap": "round",
      "stroke-dasharray": "2 16"
    }),
    [one, two].map((point, index) =>
      h.circle.key(String(index)).attrs({
        cx: String(point?.x ?? 0),
        cy: String(point?.y ?? 0),
        r: "13",
        fill: WheelColors.sparkleEdge,
        stroke: Ink,
        "stroke-width": "4"
      })
    )
  )
}

export const WheelBoard = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: {
    readonly state: WheelState
    readonly spins: number
    readonly label: string
    readonly slotLabel: (id: WheelColorId) => string
    readonly onTap: (id: WheelColorId) => M
    readonly hub: C
  }
) => {
  const state = options.state
  const frame = h.div.key(`spin-${options.spins}`).class("absolute inset-0 rounded-full")
  const spun = options.spins > 0 ? frame.onMount(animate("spin")) : frame
  return h.div.class("relative w-[min(100cqw-12px,100cqh-12px)] aspect-square").children(
    spun.children(
      h.svg
        .class("block size-full overflow-visible drop-shadow-[6px_6px_0_var(--color-ink)]")
        .attrs({ viewBox: `0 0 ${size} ${size}`, role: "group", "aria-label": options.label })
        .children(
          h.circle.attrs({
            cx: String(geometry.center),
            cy: String(geometry.center),
            r: String(geometry.outer + 6),
            fill: WheelColors.empty,
            stroke: Ink,
            "stroke-width": "4"
          }),
          WheelSlots.map((slot) => Wedge(h, state, slot.id, slot.index, options.onTap, options.slotLabel(slot.id))),
          state.asked !== null && state.link === null && AskedMark(h, state.asked),
          state.link !== null && LinkLine(h, state.link, "8"),
          state.sparkles.map((id) => Sparkles(h, id, state.sparkleKey))
        )
    ),
    h.div
      .class(
        "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 grid place-items-center size-[33%] rounded-full border-4 border-ink bg-cream"
      )
      .children(options.hub)
  )
}

export const HubIcon = <M>(h: Html.H<M>, finished: boolean, progress: string) =>
  finished
    ? h.span
        .class("grid place-items-center text-sun motion-safe:animate-bounce")
        .children(Icon(h, "sparkle", "size-[min(64px,9cqmin)] text-ink"))
    : h.span.class("font-display text-[clamp(1.2rem,5cqmin,2.4rem)] leading-none text-ink").children(progress)
