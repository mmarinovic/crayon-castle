import type { Html } from "@effect/ui/html"
import { RoadScene, RoadSquareColors } from "../../../constants/rainbow-road.ts"
import type { DieFace } from "../../../engine/rainbow-road.ts"
import { ui } from "../../../styles/ui.ts"

export interface SpinnerOptions<M> {
  readonly faces: number
  readonly angle: number
  readonly spinMs: number
  readonly enabled: boolean
  readonly glow: boolean
  readonly label: string
  readonly message: M
}

export interface DiceOptions<M> {
  readonly dice: number
  readonly face: DieFace
  readonly roll: ReadonlyArray<number>
  readonly rolling: boolean
  readonly rollKey: number
  readonly enabled: boolean
  readonly glow: boolean
  readonly label: string
  readonly message: M
}

const pipLayouts: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [],
  [[0, 0]],
  [
    [-1, -1],
    [1, 1]
  ],
  [
    [-1, -1],
    [0, 0],
    [1, 1]
  ],
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ],
  [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1]
  ],
  [
    [-1, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1]
  ]
]

const Pips = <M>(h: Html.H<M>, value: number, cx: number, cy: number, spread: number, r: number) =>
  (pipLayouts[value] ?? []).map(([dx, dy], index) =>
    h.circle.key(`pip-${index}`).attrs({
      cx: (cx + dx * spread).toFixed(1),
      cy: (cy + dy * spread).toFixed(1),
      r: r.toFixed(1),
      fill: RoadScene.pip
    })
  )

const sectorPath = (index: number, faces: number, r: number): string => {
  const from = (index / faces) * Math.PI * 2 - Math.PI / 2
  const to = ((index + 1) / faces) * Math.PI * 2 - Math.PI / 2
  const large = to - from > Math.PI ? 1 : 0
  const point = (angle: number) => `${(Math.cos(angle) * r).toFixed(1)} ${(Math.sin(angle) * r).toFixed(1)}`
  return `M0 0 L${point(from)} A${r} ${r} 0 ${large} 1 ${point(to)} Z`
}

const buttonFrame =
  "relative grid place-items-center rounded-full bg-transparent disabled:cursor-default focus-visible:outline-4 focus-visible:outline-sky"

export const Spinner = <M>(h: Html.H<M>, options: SpinnerOptions<M>) =>
  h.button
    .class(
      ui.press,
      buttonFrame,
      "size-[clamp(112px,22vmin,176px)]",
      options.glow && "motion-safe:animate-[pulse_1.6s_ease-in-out_infinite]"
    )
    .attrs({ type: "button", "aria-label": options.label })
    .disabled(!options.enabled)
    .on("click", options.message)
    .children(
      h.svg
        .class("block size-full overflow-visible")
        .attrs({ viewBox: "-110 -110 220 220", "aria-hidden": "true" })
        .children(
          h.circle.attrs({ r: "104", fill: RoadScene.ink, transform: "translate(6 6)" }),
          h.g
            .class("transition-transform ease-[cubic-bezier(0.15,0.85,0.25,1)] motion-reduce:transition-none")
            .style({
              transform: `rotate(${options.angle}deg)`,
              transitionDuration: `${options.spinMs}ms`
            })
            .children(
              Array.from({ length: options.faces }, (_, index) => {
                const mid = ((index + 0.5) / options.faces) * Math.PI * 2 - Math.PI / 2
                const lx = Math.cos(mid) * 56
                const ly = Math.sin(mid) * 56
                return h.g.key(`sector-${index}`).children(
                  h.path.attrs({
                    d: sectorPath(index, options.faces, 100),
                    fill: RoadSquareColors[(index * 2) % RoadSquareColors.length] ?? RoadScene.card,
                    stroke: RoadScene.ink,
                    "stroke-width": "5",
                    "stroke-linejoin": "round"
                  }),
                  h.g
                    .attrs({
                      transform: `translate(${lx.toFixed(1)} ${ly.toFixed(1)}) rotate(${((mid * 180) / Math.PI + 90).toFixed(1)})`
                    })
                    .children(
                      h.circle.attrs({ r: "30", fill: RoadScene.card, stroke: RoadScene.ink, "stroke-width": "3" }),
                      ...Pips(h, index + 1, 0, 0, 12, 6.5)
                    )
                )
              })
            ),
          h.circle.attrs({ r: "15", fill: RoadScene.spinnerHub, stroke: RoadScene.ink, "stroke-width": "5" }),
          h.path.attrs({
            d: "M-17 -112 L17 -112 L0 -80 Z",
            fill: RoadScene.flag,
            stroke: RoadScene.ink,
            "stroke-width": "5",
            "stroke-linejoin": "round"
          })
        )
    )

export const Dice = <M>(h: Html.H<M>, options: DiceOptions<M>) =>
  h.button
    .class(
      ui.press,
      "relative flex items-center justify-center gap-3 rounded-4xl bg-transparent disabled:cursor-default focus-visible:outline-4 focus-visible:outline-sky",
      options.glow && "motion-safe:animate-[pulse_1.6s_ease-in-out_infinite]"
    )
    .attrs({ type: "button", "aria-label": options.label })
    .disabled(!options.enabled)
    .on("click", options.message)
    .children(
      Array.from({ length: options.dice }, (_, index) => {
        const value = options.roll[index] ?? 0
        return h.svg
          .key(`die-${index}-${options.rollKey}`)
          .class(
            "block size-[clamp(84px,15vmin,124px)]",
            options.rolling && "motion-safe:animate-[spin_0.45s_ease-in-out_2]"
          )
          .attrs({ viewBox: "-6 -6 112 112", "aria-hidden": "true" })
          .children(
            h.rect.attrs({ x: "6", y: "6", width: "96", height: "96", rx: "20", fill: RoadScene.ink }),
            h.rect.attrs({
              x: "0",
              y: "0",
              width: "96",
              height: "96",
              rx: "20",
              fill: RoadScene.card,
              stroke: RoadScene.ink,
              "stroke-width": "5"
            }),
            value === 0
              ? h.svgText
                  .class("font-display")
                  .attrs({
                    x: "48",
                    y: "66",
                    "text-anchor": "middle",
                    "font-size": "54",
                    "font-weight": "800",
                    fill: RoadScene.ink
                  })
                  .children("?")
              : options.face === "numerals"
                ? h.svgText
                    .class("font-display")
                    .attrs({
                      x: "48",
                      y: "68",
                      "text-anchor": "middle",
                      "font-size": "60",
                      "font-weight": "800",
                      fill: RoadScene.ink
                    })
                    .children(String(value))
                : h.g.children(...Pips(h, value, 48, 48, 24, 9))
          )
      })
    )
