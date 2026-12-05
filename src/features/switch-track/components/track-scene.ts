import type { Html } from "@effect/ui/html"
import { IconPaths } from "../../../components/icon.ts"
import { TrackPaints, TrackScene, TrackShapes } from "../../../constants/switch-track.ts"
import type { TrackShape } from "../../../constants/switch-track.ts"
import type { TrackCar, TrackLook } from "../../../engine/switch-track.ts"
import { starPolygon } from "../../../engine/geometry.ts"

type CarState = "spawn" | "arriving" | "waiting" | "riding" | "bumping" | "flipping"

export interface TrackGeometry {
  readonly width: number
  readonly height: number
  readonly tunnelX: ReadonlyArray<number>
  readonly mouthY: number
  readonly archW: number
  readonly archH: number
  readonly signY: number
  readonly junction: { readonly x: number; readonly y: number }
  readonly wait: { readonly x: number; readonly y: number }
  readonly carScale: number
  readonly totem: { readonly x: number; readonly y: number; readonly r: number; readonly ground: number }
  readonly horizon: number
}

export const trackGeometry = (wide: boolean, tunnels: number): TrackGeometry => {
  if (wide) {
    const archW = tunnels === 2 ? 180 : 150
    const archH = archW * 0.92
    const mouthY = 350
    return {
      width: 1000,
      height: 700,
      tunnelX: Array.from({ length: tunnels }, (_, index) => 300 + (660 * (index + 0.5)) / tunnels),
      mouthY,
      archW,
      archH,
      signY: mouthY - archH - 62,
      junction: { x: 630, y: 520 },
      wait: { x: 630, y: 596 },
      carScale: 1,
      totem: { x: 135, y: 330, r: 82, ground: 640 },
      horizon: 380
    }
  }
  const archW = tunnels === 2 ? 230 : 196
  const archH = archW * 0.92
  const mouthY = 620
  return {
    width: 800,
    height: 1380,
    tunnelX: Array.from({ length: tunnels }, (_, index) => 40 + (720 * (index + 0.5)) / tunnels),
    mouthY,
    archW,
    archH,
    signY: mouthY - archH - 92,
    junction: { x: 450, y: 960 },
    wait: { x: 450, y: 1130 },
    carScale: 1.4,
    totem: { x: 128, y: 1060, r: 96, ground: 1350 },
    horizon: 660
  }
}

export interface TrackSceneOptions {
  readonly layout: "wide" | "tall"
  readonly tunnels: ReadonlyArray<TrackLook>
  readonly car: TrackCar | null
  readonly carKey: string
  readonly carState: CarState
  readonly chosen: number | null
  readonly rollMs: number
  readonly rideMs: number
  readonly bumpMs: number
  readonly sign: TrackCar | null
  readonly signKey: string
  readonly flipping: boolean
  readonly glow: ReadonlyArray<number>
  readonly hand: number | null
  readonly puff: { readonly tunnel: number; readonly key: string } | null
  readonly label: string
}

const starPath = (r: number): string => {
  const points = starPolygon({ x: 0, y: r * 0.08 }, r * 1.12, r * 0.48).map(
    (point) => `${point.x.toFixed(1)} ${point.y.toFixed(1)}`
  )
  return `M${points.join(" L")} Z`
}

const shapePath = (shape: TrackShape, r: number): string =>
  shape === "star"
    ? starPath(r)
    : shape === "circle"
      ? `M${-r} 0 A${r} ${r} 0 1 0 ${r} 0 A${r} ${r} 0 1 0 ${-r} 0 Z`
      : `M0 ${(-r * 1.1).toFixed(1)} L${(r * 1.05).toFixed(1)} ${(r * 0.8).toFixed(1)} L${(-r * 1.05).toFixed(1)} ${(r * 0.8).toFixed(1)} Z`

const patternId = (layout: string, color: number | "ink", pattern: number): string => `st-${layout}-${color}-${pattern}`

const lookFill = (layout: string, look: TrackLook): string =>
  look.pattern === 0
    ? (TrackPaints[look.color] ?? TrackScene.ink)
    : `url(#${patternId(layout, look.color, look.pattern)})`

const PatternDef = <M>(h: Html.H<M>, layout: string, color: number | "ink", pattern: number) => {
  const base = color === "ink" ? TrackScene.white : (TrackPaints[color] ?? TrackScene.ink)
  const mark = color === "ink" ? TrackScene.ink : TrackScene.white
  return h.pattern
    .key(patternId(layout, color, pattern))
    .attrs({
      id: patternId(layout, color, pattern),
      width: "16",
      height: "16",
      patternUnits: "userSpaceOnUse",
      patternTransform: pattern === 1 ? "rotate(45)" : "rotate(0)"
    })
    .children(
      h.rect.attrs({ width: "16", height: "16", fill: base }),
      pattern === 1
        ? h.rect.attrs({ x: "0", y: "0", width: "6", height: "16", fill: mark })
        : h.circle.attrs({ cx: "8", cy: "8", r: "3.6", fill: mark })
    )
}

const Defs = <M>(h: Html.H<M>, layout: string) =>
  h.defs.children(
    h.linearGradient
      .attrs({ id: `st-${layout}-sky`, x1: "0", y1: "0", x2: "0", y2: "1" })
      .children(
        h.stop.attrs({ offset: "0", "stop-color": TrackScene.skyTop }),
        h.stop.attrs({ offset: "1", "stop-color": TrackScene.skyBottom })
      ),
    h.radialGradient
      .attrs({ id: `st-${layout}-glow` })
      .children(
        h.stop.attrs({ offset: "0.55", "stop-color": TrackScene.glow, "stop-opacity": "0.85" }),
        h.stop.attrs({ offset: "1", "stop-color": TrackScene.glow, "stop-opacity": "0" })
      ),
    [0, 1, 2].flatMap((color) => [1, 2].map((pattern) => PatternDef(h, layout, color, pattern))),
    [1, 2].map((pattern) => PatternDef(h, layout, "ink", pattern))
  )

const LookShape = <M>(h: Html.H<M>, layout: string, look: TrackLook, r: number) =>
  h.path.attrs({
    d: shapePath(TrackShapes[look.shape] ?? "circle", r),
    fill: lookFill(layout, look),
    stroke: TrackScene.ink,
    "stroke-width": "5",
    "stroke-linejoin": "round"
  })

const Cloud = <M>(h: Html.H<M>, key: string, x: number, y: number, scale: number) =>
  h.g
    .key(key)
    .attr("transform", `translate(${x} ${y}) scale(${scale})`)
    .children(
      h.path.attrs({
        d: "M-60 20a30 30 0 0 1 20-48a38 38 0 0 1 70-6a28 28 0 0 1 40 30a22 22 0 0 1-10 24z",
        fill: TrackScene.cloud,
        stroke: TrackScene.ink,
        "stroke-width": "4",
        "stroke-linejoin": "round",
        opacity: "0.95"
      })
    )

const Backdrop = <M>(h: Html.H<M>, layout: "wide" | "tall", g: TrackGeometry) => {
  const { width: w, height: hh, horizon } = g
  const peaks = g.tunnelX
    .map(
      (x, index) =>
        `L${(x - g.archW * 0.9).toFixed(0)} ${horizon - 120 - (index % 2) * 40} L${x.toFixed(0)} ${g.signY - 70} L${(x + g.archW * 0.9).toFixed(0)} ${horizon - 140 + (index % 2) * 30}`
    )
    .join(" ")
  const first = g.tunnelX[0] ?? 0
  const last = g.tunnelX.at(-1) ?? w
  return h.g.children(
    h.rect.attrs({ width: String(w), height: String(hh), fill: `url(#st-${layout}-sky)` }),
    Cloud(h, "cloud-a", w * 0.18, hh * 0.1, layout === "wide" ? 0.9 : 1.1),
    Cloud(h, "cloud-b", w * 0.82, hh * 0.07, layout === "wide" ? 0.7 : 0.9),
    h.path.attrs({
      d: `M0 ${horizon - 30} Q${w * 0.25} ${horizon - 110} ${w * 0.5} ${horizon - 40} T${w} ${horizon - 60} V${hh} H0 Z`,
      fill: TrackScene.hillFar
    }),
    h.path.attrs({
      d: `M${(first - g.archW * 1.4).toFixed(0)} ${horizon + 10} ${peaks} L${(last + g.archW * 1.4).toFixed(0)} ${horizon + 10} Z`,
      fill: TrackScene.mountain,
      stroke: TrackScene.ink,
      "stroke-width": "5",
      "stroke-linejoin": "round"
    }),
    g.tunnelX.map((x, index) =>
      h.path.key(`snow-${index}`).attrs({
        d: `M${(x - 34).toFixed(0)} ${g.signY - 70 + 40} L${x.toFixed(0)} ${g.signY - 70} L${(x + 34).toFixed(0)} ${g.signY - 70 + 40} L${(x + 14).toFixed(0)} ${g.signY - 70 + 30} L${x.toFixed(0)} ${g.signY - 70 + 44} L${(x - 14).toFixed(0)} ${g.signY - 70 + 30} Z`,
        fill: TrackScene.snow,
        stroke: TrackScene.ink,
        "stroke-width": "4",
        "stroke-linejoin": "round"
      })
    ),
    h.path.attrs({
      d: `M0 ${horizon} Q${w * 0.3} ${horizon - 26} ${w * 0.6} ${horizon + 4} T${w} ${horizon - 8} V${hh} H0 Z`,
      fill: TrackScene.grass,
      stroke: TrackScene.ink,
      "stroke-width": "5"
    }),
    Decor(h, layout)
  )
}

const DecorSpots = {
  wide: {
    trees: [
      [250, 452, 0.75],
      [940, 560, 1]
    ],
    flowers: [
      [320, 650],
      [800, 660],
      [880, 470],
      [420, 560],
      [990, 680]
    ]
  },
  tall: {
    trees: [
      [705, 800, 1.1],
      [300, 1250, 0.9]
    ],
    flowers: [
      [660, 1240],
      [730, 1330],
      [600, 860],
      [260, 760],
      [380, 1350]
    ]
  }
} as const

const Tree = <M>(h: Html.H<M>, key: string, x: number, y: number, scale: number) =>
  h.g
    .key(key)
    .attr("transform", `translate(${x} ${y}) scale(${scale})`)
    .children(
      h.ellipse.attrs({ cx: "0", cy: "4", rx: "44", ry: "10", fill: TrackScene.ink, opacity: "0.15" }),
      h.rect.attrs({
        x: "-10",
        y: "-50",
        width: "20",
        height: "54",
        rx: "6",
        fill: TrackScene.woodDark,
        stroke: TrackScene.ink,
        "stroke-width": "4"
      }),
      h.path.attrs({
        d: "M-46 -58a34 34 0 0 1 22-48a40 40 0 0 1 52 -6a32 32 0 0 1 22 46a26 26 0 0 1-30 30h-44a26 26 0 0 1-22-22z",
        fill: TrackScene.leaf,
        stroke: TrackScene.ink,
        "stroke-width": "4",
        "stroke-linejoin": "round"
      }),
      h.circle.attrs({ cx: "-14", cy: "-86", r: "6", fill: TrackScene.ban }),
      h.circle.attrs({ cx: "18", cy: "-66", r: "6", fill: TrackScene.ban })
    )

const Flower = <M>(h: Html.H<M>, key: string, x: number, y: number, petal: string) =>
  h.g
    .key(key)
    .attr("transform", `translate(${x} ${y})`)
    .children(
      h.path.attrs({ d: "M0 0 V18", stroke: TrackScene.ink, "stroke-width": "3" }),
      [0, 72, 144, 216, 288].map((angle) =>
        h.circle.key(`petal-${angle}`).attrs({
          cx: (Math.cos((angle * Math.PI) / 180) * 8).toFixed(1),
          cy: (Math.sin((angle * Math.PI) / 180) * 8).toFixed(1),
          r: "6.5",
          fill: petal,
          stroke: TrackScene.ink,
          "stroke-width": "2"
        })
      ),
      h.circle.attrs({ r: "5", fill: TrackScene.glow, stroke: TrackScene.ink, "stroke-width": "2" })
    )

const Decor = <M>(h: Html.H<M>, layout: "wide" | "tall") => {
  const spots = DecorSpots[layout]
  return h.g.children(
    spots.trees.map(([x, y, scale], index) => Tree(h, `tree-${index}`, x, y, scale)),
    spots.flowers.map(([x, y], index) =>
      Flower(h, `flower-${index}`, x, y, TrackScene.petals[index % TrackScene.petals.length] ?? TrackScene.white)
    )
  )
}

const railPath = (from: { x: number; y: number }, to: { x: number; y: number }): string =>
  `M${from.x.toFixed(0)} ${from.y.toFixed(0)} Q${from.x.toFixed(0)} ${((from.y + to.y) / 2).toFixed(0)} ${to.x.toFixed(0)} ${to.y.toFixed(0)}`

const Rail = <M>(h: Html.H<M>, key: string, d: string, active: boolean, scale: number) =>
  h.g.key(key).children(
    h.path.attrs({
      d,
      fill: "none",
      stroke: TrackScene.sleeper,
      "stroke-width": String(48 * scale),
      "stroke-dasharray": `${10 * scale} ${12 * scale}`
    }),
    h.path.class("transition-[stroke] duration-300 motion-reduce:transition-none").attrs({
      d,
      fill: "none",
      stroke: active ? TrackScene.glow : TrackScene.rail,
      "stroke-width": String(30 * scale),
      "stroke-linecap": "round"
    }),
    h.path.attrs({
      d,
      fill: "none",
      stroke: TrackScene.grass,
      "stroke-width": String(18 * scale),
      "stroke-linecap": "round"
    })
  )

const Tracks = <M>(h: Html.H<M>, g: TrackGeometry, chosen: number | null, riding: boolean) => {
  const start = { x: g.junction.x, y: g.height + 20 }
  return h.g.children(
    g.tunnelX.map((x, index) =>
      Rail(h, `branch-${index}`, railPath(g.junction, { x, y: g.mouthY }), riding && chosen === index, 0.8)
    ),
    Rail(h, "trunk", `M${start.x} ${start.y} L${g.junction.x} ${g.junction.y}`, false, 1)
  )
}

const Lever = <M>(h: Html.H<M>, g: TrackGeometry, chosen: number | null) => {
  const target = chosen === null ? null : g.tunnelX[chosen]
  const angle =
    target === undefined || target === null
      ? 0
      : (Math.atan2(target - g.junction.x, g.junction.y - g.mouthY) * 180) / Math.PI
  return h.g.attr("transform", `translate(${g.junction.x} ${g.junction.y})`).children(
    h.g
      .class("transition-[rotate] duration-200 ease-out motion-reduce:transition-none")
      .style({ rotate: `${angle.toFixed(1)}deg` })
      .children(
        h.path.attrs({
          d: "M0 0 L0 -58",
          stroke: TrackScene.ink,
          "stroke-width": "10",
          "stroke-linecap": "round"
        }),
        h.circle.attrs({
          cx: "0",
          cy: "-60",
          r: "13",
          fill: TrackScene.ban,
          stroke: TrackScene.ink,
          "stroke-width": "4"
        })
      ),
    h.circle.attrs({ r: "18", fill: TrackScene.woodDark, stroke: TrackScene.ink, "stroke-width": "5" })
  )
}

const Tunnel = <M>(
  h: Html.H<M>,
  layout: string,
  g: TrackGeometry,
  look: TrackLook,
  index: number,
  options: { readonly glow: boolean; readonly banned: boolean; readonly hand: boolean }
) => {
  const x = g.tunnelX[index] ?? 0
  const w = g.archW
  const ah = g.archH
  const top = g.mouthY - ah
  const arch = `M${x - w / 2} ${g.mouthY} V${top + w / 2} A${w / 2} ${w / 2} 0 0 1 ${x + w / 2} ${top + w / 2} V${g.mouthY} Z`
  const plate = layout === "wide" ? 104 : 118
  return h.g.key(`tunnel-${index}`).children(
    options.glow &&
      h.ellipse
        .key("glow")
        .class("motion-safe:animate-pulse")
        .attrs({
          cx: String(x),
          cy: String(g.mouthY - ah * 0.45),
          rx: String(w * 0.95),
          ry: String(ah * 0.85),
          fill: `url(#st-${layout}-glow)`
        }),
    h.path.attrs({
      d: arch,
      fill: TrackScene.stone,
      stroke: TrackScene.ink,
      "stroke-width": "6",
      "stroke-linejoin": "round",
      transform: `translate(${x} ${g.mouthY}) scale(1.22 1.12) translate(${-x} ${-g.mouthY})`
    }),
    h.path.attrs({ d: arch, fill: TrackScene.tunnel, stroke: TrackScene.ink, "stroke-width": "6" }),
    h.rect.attrs({
      x: String(x - 6),
      y: String(g.signY + plate / 2 - 4),
      width: "12",
      height: String(top - (g.signY + plate / 2) + 10),
      fill: TrackScene.woodDark,
      stroke: TrackScene.ink,
      "stroke-width": "4"
    }),
    h.g
      .class(
        "[transform-box:fill-box] origin-center",
        options.glow ? "motion-safe:animate-[bounce_1s_ease-in-out_infinite]" : ""
      )
      .children(
        h.rect.attrs({
          x: String(x - plate / 2),
          y: String(g.signY - plate / 2),
          width: String(plate),
          height: String(plate),
          rx: "22",
          fill: options.glow ? TrackScene.glow : TrackScene.totemFace,
          stroke: TrackScene.ink,
          "stroke-width": "6"
        }),
        h.g.attr("transform", `translate(${x} ${g.signY})`).children(LookShape(h, layout, look, plate * 0.33))
      ),
    options.banned &&
      h.g
        .key("ban")
        .class("[transform-box:fill-box] origin-center motion-safe:animate-swirl")
        .children(
          [-1, 1].map((side) =>
            h.g.key(`bar-${side}`).children(
              h.path.attrs({
                d: `M${x - (w / 2) * side} ${top + 10} L${x + (w / 2) * side} ${g.mouthY - 6}`,
                stroke: TrackScene.ink,
                "stroke-width": "26",
                "stroke-linecap": "round"
              }),
              h.path.attrs({
                d: `M${x - (w / 2) * side} ${top + 10} L${x + (w / 2) * side} ${g.mouthY - 6}`,
                stroke: TrackScene.ban,
                "stroke-width": "16",
                "stroke-linecap": "round"
              })
            )
          )
        ),
    options.hand &&
      h.g
        .key("hand")
        .attr("transform", `translate(${x - 36} ${g.mouthY + 8}) scale(3)`)
        .children(
          h.g.class("[transform-box:fill-box] motion-safe:animate-bounce").children(
            h.path.attrs({
              d: IconPaths.hand,
              fill: TrackScene.white,
              stroke: TrackScene.ink,
              "stroke-width": "1.6",
              "stroke-linecap": "round",
              "stroke-linejoin": "round"
            })
          )
        )
  )
}

const wheelSpokes = "M-12 0 H12 M0 -12 V12"

const Car = <M>(h: Html.H<M>, layout: string, car: TrackCar, rolling: boolean) =>
  h.g.children(
    h.ellipse.attrs({ cx: "0", cy: "58", rx: "86", ry: "12", fill: TrackScene.ink, opacity: "0.18" }),
    h.rect.attrs({ x: "-104", y: "8", width: "208", height: "14", rx: "7", fill: TrackScene.ink }),
    h.rect.attrs({
      x: "-86",
      y: "-66",
      width: "172",
      height: "98",
      rx: "18",
      fill: TrackScene.wood,
      stroke: TrackScene.ink,
      "stroke-width": "6"
    }),
    h.rect.attrs({
      x: "-96",
      y: "-80",
      width: "192",
      height: "22",
      rx: "10",
      fill: TrackScene.woodDark,
      stroke: TrackScene.ink,
      "stroke-width": "6"
    }),
    h.rect.attrs({
      x: "-56",
      y: "-54",
      width: "112",
      height: "76",
      rx: "14",
      fill: TrackScene.white,
      stroke: TrackScene.ink,
      "stroke-width": "5"
    }),
    h.g.attr("transform", "translate(0 -16)").children(LookShape(h, layout, car, 30)),
    [-50, 50].map((x) =>
      h.g
        .key(`wheel-${x}`)
        .attr("transform", `translate(${x} 38)`)
        .children(
          h.circle.attrs({ r: "21", fill: TrackScene.wheel }),
          h.g
            .class(
              "[transform-box:fill-box] origin-center",
              rolling ? "motion-safe:animate-[spin_0.5s_linear_infinite]" : ""
            )
            .children(
              h.circle.attrs({ r: "12", fill: TrackScene.woodDark }),
              h.path.attrs({ d: wheelSpokes, stroke: TrackScene.ink, "stroke-width": "4" })
            )
        )
    )
  )

interface CarMotion {
  readonly transform: string
  readonly transition: string
  readonly opacity: string
}

const at = (x: number, y: number, scale: number): string =>
  `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(3)})`

const carMotion = (
  g: TrackGeometry,
  state: CarState,
  chosen: number | null,
  timing: { readonly rollMs: number; readonly rideMs: number; readonly bumpMs: number }
): CarMotion => {
  const s = g.carScale
  const tunnelX = chosen === null ? g.wait.x : (g.tunnelX[chosen] ?? g.wait.x)
  switch (state) {
    case "spawn":
    case "flipping":
      return { transform: at(g.wait.x, g.height + 160, s), transition: "none", opacity: "1" }
    case "arriving":
      return {
        transform: at(g.wait.x, g.wait.y, s),
        transition: `transform ${timing.rollMs}ms cubic-bezier(0.2, 0.7, 0.3, 1)`,
        opacity: "1"
      }
    case "waiting":
      return {
        transform: at(g.wait.x, g.wait.y, s),
        transition: "transform 460ms cubic-bezier(0.34, 1.56, 0.64, 1)",
        opacity: "1"
      }
    case "riding":
      return {
        transform: at(tunnelX, g.mouthY - g.archH * 0.18, s * 0.42),
        transition: `transform ${timing.rideMs}ms cubic-bezier(0.45, 0, 0.7, 1), opacity ${Math.round(timing.rideMs * 0.3)}ms linear ${Math.round(timing.rideMs * 0.7)}ms`,
        opacity: "0"
      }
    case "bumping": {
      const share = 0.32
      return {
        transform: at(
          g.wait.x + (tunnelX - g.wait.x) * share,
          g.wait.y + (g.mouthY - g.wait.y) * share,
          s * (1 - 0.58 * share)
        ),
        transition: `transform ${Math.round(timing.bumpMs * 0.6)}ms cubic-bezier(0.5, 0, 0.9, 0.6)`,
        opacity: "1"
      }
    }
  }
}

const SignFace = <M>(h: Html.H<M>, layout: string, sign: TrackCar, tunnels: ReadonlyArray<TrackLook>, r: number) => {
  if (sign.ban !== null) {
    const look = tunnels[sign.ban]
    const w = r * 1.1
    return h.g.children(
      h.path.attrs({
        d: `M${-w / 2} ${r * 0.5} V${-r * 0.05} A${w / 2} ${w / 2} 0 0 1 ${w / 2} ${-r * 0.05} V${r * 0.5} Z`,
        fill: look === undefined ? TrackScene.tunnel : (TrackPaints[look.color] ?? TrackScene.tunnel),
        stroke: TrackScene.ink,
        "stroke-width": "6"
      }),
      [-1, 1].map((side) =>
        h.path.key(`x-${side}`).attrs({
          d: `M${-r * 0.62 * side} ${-r * 0.62} L${r * 0.62 * side} ${r * 0.62}`,
          stroke: TrackScene.ban,
          "stroke-width": String(r * 0.2),
          "stroke-linecap": "round"
        })
      )
    )
  }
  if (sign.rule === "color") {
    const slices = TrackScene.splash.length
    return h.g.children(
      TrackScene.splash.map((color, index) => {
        const a0 = (index / slices) * Math.PI * 2 - Math.PI / 2
        const a1 = ((index + 1) / slices) * Math.PI * 2 - Math.PI / 2
        const rr = r * 0.7
        return h.path.key(`slice-${index}`).attrs({
          d: `M0 0 L${(Math.cos(a0) * rr).toFixed(1)} ${(Math.sin(a0) * rr).toFixed(1)} A${rr} ${rr} 0 0 1 ${(Math.cos(a1) * rr).toFixed(1)} ${(Math.sin(a1) * rr).toFixed(1)} Z`,
          fill: color,
          stroke: TrackScene.ink,
          "stroke-width": "4",
          "stroke-linejoin": "round"
        })
      }),
      h.circle.attrs({ r: String(r * 0.16), fill: TrackScene.white, stroke: TrackScene.ink, "stroke-width": "4" })
    )
  }
  if (sign.rule === "shape") {
    const spots: ReadonlyArray<readonly [TrackShape, number, number]> = [
      ["star", 0, -r * 0.36],
      ["circle", -r * 0.36, r * 0.3],
      ["triangle", r * 0.36, r * 0.3]
    ]
    return h.g.children(
      spots.map(([shape, x, y]) =>
        h.path.key(shape).attrs({
          d: shapePath(shape, r * 0.24),
          transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`,
          fill: TrackScene.white,
          stroke: TrackScene.ink,
          "stroke-width": "6",
          "stroke-linejoin": "round"
        })
      )
    )
  }
  return h.g.children(
    [1, 2].map((pattern, index) =>
      h.rect.key(`swatch-${pattern}`).attrs({
        x: String(index === 0 ? -r * 0.62 : r * 0.04),
        y: String(-r * 0.4),
        width: String(r * 0.58),
        height: String(r * 0.8),
        rx: "10",
        fill: `url(#${patternId(layout, "ink", pattern)})`,
        stroke: TrackScene.ink,
        "stroke-width": "5"
      })
    )
  )
}

const Totem = <M>(
  h: Html.H<M>,
  layout: string,
  g: TrackGeometry,
  sign: TrackCar | null,
  signKey: string,
  flipping: boolean,
  tunnels: ReadonlyArray<TrackLook>
) => {
  const { x, y, r, ground } = g.totem
  return h.g.children(
    h.rect.attrs({
      x: String(x - 12),
      y: String(y),
      width: "24",
      height: String(ground - y),
      fill: TrackScene.totemPole,
      stroke: TrackScene.ink,
      "stroke-width": "5"
    }),
    h.ellipse.attrs({ cx: String(x), cy: String(ground), rx: "46", ry: "12", fill: TrackScene.ink, opacity: "0.2" }),
    flipping &&
      h.circle
        .key(`ring-${signKey}`)
        .class("[transform-box:fill-box] origin-center motion-safe:animate-ping")
        .attrs({
          cx: String(x),
          cy: String(y),
          r: String(r),
          fill: "none",
          stroke: TrackScene.glow,
          "stroke-width": "14"
        }),
    flipping &&
      h.circle
        .key("halo")
        .class("motion-safe:animate-pulse")
        .attrs({
          cx: String(x),
          cy: String(y),
          r: String(r * 1.5),
          fill: `url(#st-${layout}-glow)`
        }),
    h.circle.attrs({
      cx: String(x),
      cy: String(y),
      r: String(r + 12),
      fill: TrackScene.woodDark,
      stroke: TrackScene.ink,
      "stroke-width": "6"
    }),
    h.g
      .key(`face-${signKey}`)
      .class(
        "[transform-box:fill-box] origin-center transition-[scale] duration-500 ease-out starting:scale-x-0 motion-reduce:transition-none"
      )
      .children(
        h.circle.attrs({
          cx: String(x),
          cy: String(y),
          r: String(r),
          fill: TrackScene.totemFace,
          stroke: TrackScene.ink,
          "stroke-width": "6"
        }),
        sign !== null && h.g.attr("transform", `translate(${x} ${y})`).children(SignFace(h, layout, sign, tunnels, r))
      ),
    [-1, 1].map((side) =>
      h.circle.key(`bolt-${side}`).attrs({
        cx: String(x + side * (r + 2)),
        cy: String(y),
        r: "7",
        fill: TrackScene.glow,
        stroke: TrackScene.ink,
        "stroke-width": "3"
      })
    )
  )
}

const Puff = <M>(h: Html.H<M>, g: TrackGeometry, tunnel: number, key: string) => {
  const x = g.tunnelX[tunnel] ?? 0
  const y = g.mouthY - g.archH - 10
  return h.g.key(key).children(
    [
      [-40, 10, 26, 0],
      [0, -14, 34, 120],
      [44, 6, 24, 220],
      [-12, -48, 22, 320],
      [28, -40, 18, 420]
    ].map(([dx = 0, dy = 0, r = 20, delay = 0], index) =>
      h.circle
        .key(`puff-${index}`)
        .class("[transform-box:fill-box] origin-center opacity-0 motion-safe:animate-reveal-star")
        .style({ animationDelay: `${delay}ms` })
        .attrs({
          cx: String(x + dx),
          cy: String(y + dy),
          r: String(r),
          fill: TrackScene.steam,
          stroke: TrackScene.ink,
          "stroke-width": "3"
        })
    )
  )
}

export const TrackSceneView = <M>(h: Html.H<M>, options: TrackSceneOptions) => {
  const layout = options.layout
  const g = trackGeometry(layout === "wide", options.tunnels.length)
  const motion = carMotion(g, options.carState, options.chosen, options)
  const rolling = options.carState === "arriving" || options.carState === "riding" || options.carState === "bumping"
  const banned = options.sign?.ban ?? null
  return h.svg
    .class("block size-full")
    .attrs({
      viewBox: `0 0 ${g.width} ${g.height}`,
      role: "img",
      "aria-label": options.label,
      preserveAspectRatio: "xMidYMid meet"
    })
    .children(
      Defs(h, layout),
      Backdrop(h, layout, g),
      Tracks(h, g, options.chosen, options.carState === "riding"),
      options.tunnels.map((look, index) =>
        Tunnel(h, layout, g, look, index, {
          glow: options.glow.includes(index),
          banned: banned === index,
          hand: options.hand === index
        })
      ),
      options.puff !== null && Puff(h, g, options.puff.tunnel, options.puff.key),
      Lever(h, g, options.carState === "riding" || options.carState === "bumping" ? options.chosen : null),
      Totem(h, layout, g, options.sign, options.signKey, options.flipping, options.tunnels),
      options.car !== null &&
        h.g
          .key(options.carKey)
          .class("motion-reduce:transition-none!")
          .style({
            transform: motion.transform,
            transition: motion.transition,
            opacity: motion.opacity
          })
          .children(Car(h, layout, options.car, rolling))
    )
}
