import type { Html } from "@effect/ui/html"
import { BrandSun, Ink } from "../../../constants/brand.ts"
import { FactoryColors } from "../../../constants/color-conveyor.ts"
import { GateSlot, hasGate, laneSlots, WhiteMarble } from "../../../engine/color-conveyor.ts"
import type { Frame, Layout, Machine, Marble, Route, Spot } from "../../../engine/color-conveyor.ts"
import { animate } from "../../../components/game-kit/motion.ts"
import { MachineArt, MarbleArt } from "./factory-art.ts"
import { OrientedLayout } from "../../../components/oriented.ts"

interface Point {
  readonly x: number
  readonly y: number
}

const Step = 108
const SlotSize = 92

export type Orientation = "across" | "down"

interface Geometry {
  readonly orientation: Orientation
  readonly width: number
  readonly height: number
  readonly hopper: Point
  readonly slots: Readonly<Record<string, Point>>
  readonly boxes: Readonly<Partial<Record<Route, Point>>>
  readonly rejects: Readonly<Partial<Record<Route, Point>>>
  readonly rails: ReadonlyArray<string>
  readonly wish: Point
}

interface Flow {
  readonly along: number
  readonly side: number
}

const pathOf = (points: ReadonlyArray<Point>, curved: boolean): string => {
  const [first, ...rest] = points
  if (first === undefined) {
    return ""
  }
  if (!curved || rest.length < 4) {
    return `M${first.x} ${first.y}${rest.map((point) => `L${point.x} ${point.y}`).join("")}`
  }
  const [c1, c2, end, ...tail] = rest
  return `M${first.x} ${first.y}C${c1?.x} ${c1?.y} ${c2?.x} ${c2?.y} ${end?.x} ${end?.y}${tail.map((point) => `L${point.x} ${point.y}`).join("")}`
}

const geometryOf = (layout: Layout, orientation: Orientation): Geometry => {
  const down = orientation === "down"
  const gate = hasGate(layout)
  const start = down ? 98 : 52
  const boxGap = down ? 70 : 10
  const center = gate ? (down ? 250 : 260) : down ? 82 : 128
  const lanes = gate ? (down ? { top: 138, bottom: 362 } : { top: 140, bottom: 380 }) : { top: center, bottom: center }
  const point = (flow: Flow): Point => (down ? { x: flow.side, y: flow.along } : { x: flow.along, y: flow.side })
  const slots: Record<string, Point> = {}
  laneSlots(layout, "main").forEach((slot, index) => {
    slots[slot] = point({ along: start + Step * (index + 1), side: center })
  })
  const hopper = point({ along: start, side: center })
  if (!gate) {
    const boxAlong = start + Step * (layout.main + 1) + boxGap
    const box = point({ along: boxAlong, side: center })
    return {
      orientation,
      width: down ? 236 : boxAlong + 62,
      height: down ? boxAlong + 72 : 286,
      hopper,
      slots,
      boxes: { out: box },
      wish: { x: 0, y: -66 },
      rejects: { out: point({ along: boxAlong - (down ? 92 : Step * 0.5), side: center + (down ? 104 : 108) }) },
      rails: [pathOf([hopper, box], false)]
    }
  }
  const gateAlong = start + Step * (layout.main + 1)
  const gatePoint = point({ along: gateAlong, side: center })
  slots[GateSlot] = gatePoint
  const boxAlong = gateAlong + Step * (layout.branch + 1) + boxGap
  for (const lane of ["top", "bottom"] as const) {
    laneSlots(layout, lane).forEach((slot, index) => {
      slots[slot] = point({ along: gateAlong + Step * (index + 1), side: lanes[lane] })
    })
  }
  const branch = (lane: "top" | "bottom") =>
    pathOf(
      [
        gatePoint,
        point({ along: gateAlong + Step * 0.6, side: center }),
        point({ along: gateAlong + Step * 0.4, side: lanes[lane] }),
        point({ along: gateAlong + Step, side: lanes[lane] }),
        point({ along: boxAlong, side: lanes[lane] })
      ],
      true
    )
  const rejectSide = (lane: "top" | "bottom"): number =>
    lanes[lane] + (lane === "top" ? (down ? -100 : -92) : down ? 100 : 92)
  return {
    orientation,
    width: down ? 500 : boxAlong + 162,
    height: down ? boxAlong + 72 : 530,
    wish: down ? { x: 0, y: -66 } : { x: 104, y: -4 },
    hopper,
    slots,
    boxes: {
      top: point({ along: boxAlong, side: lanes.top }),
      bottom: point({ along: boxAlong, side: lanes.bottom })
    },
    rejects: {
      top: point({ along: boxAlong - (down ? 92 : Step * 0.5), side: rejectSide("top") }),
      bottom: point({ along: boxAlong - (down ? 92 : Step * 0.5), side: rejectSide("bottom") })
    },
    rails: [pathOf([hopper, gatePoint], false), branch("top"), branch("bottom")]
  }
}

const Routes: ReadonlyArray<Route> = ["out", "top", "bottom"]

const traceOffset = (geometry: Geometry): Point =>
  geometry.orientation === "down" ? { x: SlotSize / 2 + 24, y: 0 } : { x: 0, y: SlotSize / 2 + 22 }

const spotPoint = (geometry: Geometry, spot: Spot): Point => {
  switch (spot.at) {
    case "hopper":
      return geometry.hopper
    case "gate":
      return geometry.slots[GateSlot] ?? geometry.hopper
    case "slot":
      return geometry.slots[spot.slot] ?? geometry.hopper
    case "box": {
      const box = geometry.boxes[spot.route] ?? geometry.hopper
      return { x: box.x, y: box.y + 4 }
    }
    case "reject":
      return geometry.rejects[spot.route] ?? geometry.hopper
  }
}

interface SlotView {
  readonly slot: string
  readonly machine: Machine | null
  readonly label: string
  readonly selected: boolean
  readonly hinted: boolean
  readonly fresh: boolean
  readonly busy: boolean
}

const Rails = <M>(h: Html.H<M>, geometry: Geometry) =>
  h.g.key("rails").children(
    geometry.rails.map((d, index) =>
      h.g.key(`rail-${index}`).children(
        h.path.key("under").attrs({ d, fill: "none", stroke: Ink, "stroke-width": "34", "stroke-linecap": "round" }),
        h.path
          .key("wood")
          .attrs({ d, fill: "none", stroke: FactoryColors.rail, "stroke-width": "26", "stroke-linecap": "round" }),
        h.path.key("groove").attrs({
          d,
          fill: "none",
          stroke: FactoryColors.railDark,
          "stroke-width": "4",
          "stroke-dasharray": "2 14",
          "stroke-linecap": "round"
        })
      )
    )
  )

const Hopper = <M>(h: Html.H<M>, at: Point, label: string, waiting: number) =>
  h.g
    .key("hopper")
    .attrs({ transform: `translate(${at.x} ${at.y})`, role: "img", "aria-label": label })
    .children(
      h.path.attrs({
        d: "M-40 -78h80l-24 44h-32z",
        fill: FactoryColors.box,
        stroke: Ink,
        "stroke-width": "5",
        "stroke-linejoin": "round"
      }),
      ...Array.from({ length: Math.min(waiting, 3) }, (_, index) =>
        h.g
          .key(`waiting-${index}`)
          .attrs({ transform: `translate(${-18 + index * 18} ${-86 + (index % 2) * 6})` })
          .children(MarbleArt(h, WhiteMarble, 11))
      ),
      h.rect.attrs({
        x: "-18",
        y: "-36",
        width: "36",
        height: "14",
        fill: FactoryColors.boxDark,
        stroke: Ink,
        "stroke-width": "5"
      })
    )

const SlotFrame = <M>(h: Html.H<M>, at: Point, view: SlotView, gate: boolean, turned: boolean, onTap: M) => {
  const half = SlotSize / 2
  const empty = view.machine === null
  return h.g
    .key(view.slot)
    .attrs({
      transform: `translate(${at.x} ${at.y})`,
      role: "button",
      "aria-label": view.label,
      "aria-pressed": String(view.selected)
    })
    .class(view.busy ? "" : "cursor-pointer")
    .on("click", onTap)
    .children(
      h.rect.key("hit").attrs({
        x: String(-half - 6),
        y: String(-half - 6),
        width: String(SlotSize + 12),
        height: String(SlotSize + 12),
        fill: "transparent"
      }),
      gate
        ? h.path.key("frame").attrs({
            d: `M0 ${-half - 4}L${half + 4} 0L0 ${half + 4}L${-half - 4} 0Z`,
            fill: empty ? FactoryColors.slot : "white",
            stroke: view.selected || view.hinted ? BrandSun : Ink,
            "stroke-width": view.selected || view.hinted ? "9" : "5",
            "stroke-dasharray": empty && !view.selected ? "10 8" : "none",
            "stroke-linejoin": "round"
          })
        : h.rect.key("frame").attrs({
            x: String(-half),
            y: String(-half),
            width: String(SlotSize),
            height: String(SlotSize),
            rx: "20",
            fill: empty ? FactoryColors.slot : "white",
            stroke: view.selected || view.hinted ? BrandSun : Ink,
            "stroke-width": view.selected || view.hinted ? "9" : "5",
            "stroke-dasharray": empty && !view.selected ? "10 8" : "none"
          }),
      view.hinted
        ? h.circle
            .key("hint")
            .class("[transform-box:fill-box] origin-center motion-safe:animate-ping")
            .attrs({ r: String(half - 8), fill: BrandSun, opacity: "0.5" })
        : null,
      empty
        ? h.path.key("plus").attrs({
            d: "M-12 0h24 M0 -12v24",
            stroke: FactoryColors.railDark,
            "stroke-width": "6",
            "stroke-linecap": "round",
            opacity: view.selected ? "1" : "0.5"
          })
        : h.g
            .key(`machine-${JSON.stringify(view.machine)}`)
            .class("[transform-box:fill-box] origin-center")
            .attrs({ transform: gate ? (turned ? "rotate(-90) scale(0.62)" : "scale(0.62)") : "scale(0.78)" })
            .onMount(animate(view.fresh ? "pop" : "glow"))
            .children(MachineArt(h, view.machine))
    )
}

const Crate = <M>(
  h: Html.H<M>,
  at: Point,
  wish: Point,
  target: Marble | undefined,
  landed: number,
  label: string,
  cheer: boolean
) =>
  h.g
    .key(`box-${at.x}-${at.y}`)
    .attrs({ transform: `translate(${at.x} ${at.y})`, role: "img", "aria-label": label })
    .children(
      h.g
        .key(cheer ? "cheer" : "rest")
        .class("[transform-box:fill-box] origin-bottom")
        .onMount(animate(cheer ? "wobble" : "glow"))
        .children(
          h.rect.attrs({
            x: "-50",
            y: "-6",
            width: "100",
            height: "62",
            rx: "10",
            fill: FactoryColors.box,
            stroke: Ink,
            "stroke-width": "5"
          }),
          h.path.attrs({ d: "M-50 14h100 M-50 34h100", stroke: FactoryColors.boxDark, "stroke-width": "4" }),
          ...Array.from({ length: Math.min(landed, 4) }, (_, index) =>
            h.g
              .key(`landed-${index}`)
              .attrs({ transform: `translate(${-33 + index * 22} -10)` })
              .children(target === undefined ? null : MarbleArt(h, target, 11))
          ),
          h.rect.attrs({
            x: "-54",
            y: "-12",
            width: "108",
            height: "16",
            rx: "6",
            fill: FactoryColors.boxDark,
            stroke: Ink,
            "stroke-width": "5"
          }),
          h.circle.attrs({
            cx: String(wish.x),
            cy: String(wish.y),
            r: "38",
            fill: "white",
            stroke: Ink,
            "stroke-width": "4",
            "stroke-dasharray": "6 6"
          }),
          target === undefined
            ? null
            : h.g.attrs({ transform: `translate(${wish.x} ${wish.y})` }).children(MarbleArt(h, target, 28)),
          h.path.attrs({
            d: wish.x === 0 ? "M-8 -22l8 7 8-7" : "M66 -12l-8 8 8 8",
            fill: "none",
            stroke: Ink,
            "stroke-width": "5",
            "stroke-linecap": "round",
            "stroke-linejoin": "round"
          })
        )
    )

const Spring = <M>(h: Html.H<M>, at: Point, label: string) =>
  h.g
    .key(`spring-${at.x}-${at.y}`)
    .attrs({ transform: `translate(${at.x} ${at.y})`, role: "img", "aria-label": label })
    .children(
      h.path.attrs({
        d: "M-26 34h52 M-18 34l36-8-36-8 36-8-36-8 36-8",
        fill: "none",
        stroke: FactoryColors.spring,
        "stroke-width": "6",
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      }),
      h.rect.attrs({
        x: "-30",
        y: "34",
        width: "60",
        height: "10",
        rx: "5",
        fill: FactoryColors.railDark,
        stroke: Ink,
        "stroke-width": "4"
      })
    )

export interface BoardOptions<M> {
  readonly layout: Layout
  readonly slots: ReadonlyArray<SlotView>
  readonly targets: Readonly<Partial<Record<Route, Marble>>>
  readonly frames: ReadonlyArray<Frame>
  readonly frame: number
  readonly active: boolean
  readonly rejected: boolean
  readonly trace: Readonly<Record<string, Marble>>
  readonly inputs: number
  readonly cheer: boolean
  readonly labels: {
    readonly board: string
    readonly hopper: string
    readonly box: string
    readonly reject: string
  }
  readonly onSlot: (slot: string) => M
}

const landedCount = (frames: ReadonlyArray<Frame>, upTo: number, route: Route): number =>
  frames.filter((frame, index) => index <= upTo && frame.spot.at === "box" && frame.spot.route === route).length

const FactoryBoard = <M>(h: Html.H<M>, options: BoardOptions<M>, orientation: Orientation) => {
  const geometry = geometryOf(options.layout, orientation)
  const offset = traceOffset(geometry)
  const current = options.active ? options.frames[options.frame] : undefined
  const marbleAt = current === undefined ? geometry.hopper : spotPoint(geometry, current.spot)
  const marbleState = current?.state ?? WhiteMarble
  const started =
    current === undefined ? 0 : current.marble + (current.spot.at === "box" || current.spot.at === "reject" ? 1 : 0)
  return h.svg
    .key(orientation)
    .class("block size-full", orientation === "down" ? "hidden tall:block" : "tall:hidden")
    .attrs({
      viewBox: `0 0 ${geometry.width} ${geometry.height}`,
      role: "group",
      "aria-label": options.labels.board
    })
    .children(
      h.rect.key("floor").attrs({
        x: "4",
        y: "4",
        width: String(geometry.width - 8),
        height: String(geometry.height - 8),
        rx: "34",
        fill: FactoryColors.floor,
        stroke: Ink,
        "stroke-width": "6"
      }),
      Rails(h, geometry),
      Hopper(h, geometry.hopper, options.labels.hopper, options.inputs - started),
      h.g.key("rejects").children(
        Routes.flatMap((route) => {
          const at = geometry.rejects[route]
          return at === undefined ? [] : [h.g.key(route).children(Spring(h, at, options.labels.reject))]
        })
      ),
      h.g.key("slots").children(
        options.slots.map((view) => {
          const at = geometry.slots[view.slot]
          return at === undefined
            ? null
            : SlotFrame(h, at, view, view.slot === GateSlot, orientation === "down", options.onSlot(view.slot))
        })
      ),
      h.g.key("trace").children(
        Object.entries(options.trace).map(([slot, marble]) => {
          const at = geometry.slots[slot]
          return at === undefined
            ? null
            : h.g
                .key(`trace-${slot}`)
                .attrs({ transform: `translate(${at.x + offset.x} ${at.y + offset.y})` })
                .children(
                  h.g
                    .class("[transform-box:fill-box] origin-center")
                    .onMount(animate("land"))
                    .children(MarbleArt(h, marble, 15))
                )
        })
      ),
      current === undefined
        ? null
        : h.g
            .key(`marble-${current.marble}`)
            .class("pointer-events-none")
            .style({
              transform: `translate(${marbleAt.x}px, ${marbleAt.y}px)`,
              transition: "transform 0.38s cubic-bezier(0.45, 0, 0.3, 1.25)"
            })
            .children(
              h.g
                .key(`state-${options.frame}`)
                .class(
                  "[transform-box:fill-box] origin-center",
                  options.rejected && current.spot.at === "reject" && "motion-safe:animate-bounce"
                )
                .onMount(animate(current.changed ? "pop" : current.spot.at === "box" ? "land" : "glow"))
                .children(
                  current.changed
                    ? h.circle
                        .key("splash")
                        .class("[transform-box:fill-box] origin-center motion-safe:animate-ping")
                        .attrs({ r: "34", fill: "none", stroke: BrandSun, "stroke-width": "8" })
                    : null,
                  MarbleArt(h, marbleState, 30)
                )
            ),
      h.g.key("boxes").children(
        Routes.flatMap((route) => {
          const at = geometry.boxes[route]
          return at === undefined
            ? []
            : [
                h.g
                  .key(route)
                  .children(
                    Crate(
                      h,
                      at,
                      geometry.wish,
                      options.targets[route],
                      current === undefined ? 0 : landedCount(options.frames, options.frame, route),
                      options.labels.box,
                      options.cheer
                    )
                  )
              ]
        })
      )
    )
}

export const FactoryBoards = <M>(h: Html.H<M>, options: BoardOptions<M>) =>
  OrientedLayout(h, FactoryBoard(h, options, "across"), FactoryBoard(h, options, "down"))
