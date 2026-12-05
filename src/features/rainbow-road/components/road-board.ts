import type { Html } from "@effect/ui/html"
import { IconPaths } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import { RoadPigmentColors, RoadScene, RoadSquareColors } from "../../../constants/rainbow-road.ts"
import { castleCell, lineCount, roadCells } from "../../../engine/rainbow-road.ts"
import type { RoadLevel } from "../../../engine/rainbow-road.ts"

type RoadLayout = "wide" | "tall"

interface Point {
  readonly x: number
  readonly y: number
}

export interface RoadGeometry {
  readonly width: number
  readonly height: number
  readonly cellW: number
  readonly cellH: number
  readonly centers: ReadonlyArray<Point>
  readonly castle: Point
  readonly start: Point
  readonly sky: number
  readonly castleW: number
  readonly castleH: number
}

const pad = 18
const castleRoom = 150
const startRoom = 96

const roadGeometry = (layout: RoadLayout, squares: number, perLine: number): RoadGeometry => {
  const lines = lineCount(squares, perLine)
  const castle = castleCell(squares, perLine)
  const cells = roadCells(squares, perLine)
  if (layout === "wide") {
    const cellW = 100
    const cellH = lines === 1 ? 150 : lines === 2 ? 120 : lines <= 5 ? 110 : 100
    const sky = lines === 1 ? 380 : lines === 2 ? 200 : 0
    const left = castle.slot === -1 ? castleRoom : startRoom
    const right = castle.slot === perLine ? castleRoom : 0
    const center = (line: number, slot: number): Point => ({
      x: pad + left + slot * cellW + cellW / 2,
      y: pad + sky + (lines - 1 - line) * cellH + cellH / 2
    })
    const castleAt = center(castle.line, 0)
    return {
      width: pad * 2 + left + right + perLine * cellW,
      height: pad * 2 + sky + lines * cellH,
      sky,
      cellW,
      cellH,
      centers: cells.map((cell) => center(cell.line, cell.slot)),
      castle: {
        x: castle.slot === -1 ? pad + castleRoom / 2 : pad + left + perLine * cellW + castleRoom / 2,
        y: castleAt.y
      },
      start: { x: pad + left - startRoom / 2, y: center(0, 0).y },
      castleW: castleRoom,
      castleH: Math.max(cellH, 130)
    }
  }
  const cellW = lines === 1 ? 240 : lines === 2 ? 170 : 100
  const cellH = 100
  const top = castle.slot === perLine ? castleRoom : 0
  const bottom = castle.slot === -1 ? castleRoom : startRoom
  const center = (line: number, slot: number): Point => ({
    x: pad + line * cellW + cellW / 2,
    y: pad + top + (perLine - 1 - slot) * cellH + cellH / 2
  })
  const castleAt = center(castle.line, 0)
  return {
    width: pad * 2 + lines * cellW,
    sky: 0,
    height: pad * 2 + top + bottom + perLine * cellH,
    cellW,
    cellH,
    centers: cells.map((cell) => center(cell.line, cell.slot)),
    castle: {
      x: castleAt.x,
      y: castle.slot === perLine ? pad + castleRoom / 2 : pad + top + perLine * cellH + castleRoom / 2
    },
    start: { x: center(0, 0).x, y: pad + top + perLine * cellH + startRoom / 2 },
    castleW: Math.min(cellW, 170),
    castleH: castleRoom
  }
}

const pointOf = (geometry: RoadGeometry, square: number): Point =>
  square <= 0 ? (geometry.centers[0] ?? geometry.castle) : (geometry.centers[square - 1] ?? geometry.castle)

export interface RoadToken {
  readonly color: string
  readonly icon: IconName
  readonly position: number
  readonly current: boolean
}

export interface RoadBoardOptions<M> {
  readonly layout: RoadLayout
  readonly level: RoadLevel
  readonly perLine: number
  readonly paint: ReadonlyArray<string | null>
  readonly tokens: ReadonlyArray<RoadToken>
  readonly glow: number | null
  readonly missed: number | null
  readonly missKey: number
  readonly active: boolean
  readonly label: string
  readonly squareLabel: (square: number) => string
  readonly castleLabel: string
  readonly onSquare: (square: number) => M
}

const mid = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

const pct = (value: number, total: number): string => `${((value / total) * 100).toFixed(3)}%`

const blob = (r: number, seed: number): string => {
  const points = Array.from({ length: 9 }, (_, index) => {
    const angle = (index / 9) * Math.PI * 2
    const wobble = 0.82 + (((seed * 7 + index * 13) % 9) / 9) * 0.32
    return { x: Math.cos(angle) * r * wobble, y: Math.sin(angle) * r * wobble }
  })
  const last = points.at(-1) ?? { x: r, y: 0 }
  const first = points[0] ?? { x: r, y: 0 }
  const start = mid(last, first)
  const segments = points.map((point, index) => {
    const next = points[(index + 1) % points.length] ?? first
    const end = mid(point, next)
    return `Q${point.x.toFixed(1)} ${point.y.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`
  })
  return `M${start.x.toFixed(1)} ${start.y.toFixed(1)} ${segments.join(" ")} Z`
}

const Castle = <M>(h: Html.H<M>, at: Point, w: number, hgt: number) => {
  const s = Math.min(w / 150, hgt / 140)
  return h.g.attrs({ transform: `translate(${at.x} ${at.y}) scale(${s.toFixed(3)})` }).children(
    h.rect.attrs({ x: "-50", y: "-20", width: "100", height: "70", rx: "6", fill: RoadScene.castleWall }),
    h.rect.attrs({ x: "-62", y: "-42", width: "30", height: "92", rx: "5", fill: RoadScene.castleWall }),
    h.rect.attrs({ x: "32", y: "-42", width: "30", height: "92", rx: "5", fill: RoadScene.castleWall }),
    h.path.attrs({ d: "M-66 -40 L-47 -68 L-28 -40 Z", fill: RoadScene.castleRoof }),
    h.path.attrs({ d: "M28 -40 L47 -68 L66 -40 Z", fill: RoadScene.castleRoof }),
    h.path.attrs({ d: "M-30 -18 L0 -56 L30 -18 Z", fill: RoadScene.castleRoof }),
    h.path.attrs({
      d: "M0 -56 V-80 M0 -80 L18 -74 L0 -68",
      stroke: RoadScene.ink,
      "stroke-width": "4",
      fill: RoadScene.flag
    }),
    h.path.attrs({ d: "M-16 50 V22 a16 16 0 0 1 32 0 V50 Z", fill: RoadScene.castleDoor }),
    h.g
      .attrs({ fill: "none", stroke: RoadScene.ink, "stroke-width": "5", "stroke-linejoin": "round" })
      .children(
        h.rect.attrs({ x: "-50", y: "-20", width: "100", height: "70", rx: "6" }),
        h.rect.attrs({ x: "-62", y: "-42", width: "30", height: "92", rx: "5" }),
        h.rect.attrs({ x: "32", y: "-42", width: "30", height: "92", rx: "5" }),
        h.path.attrs({ d: "M-66 -40 L-47 -68 L-28 -40 Z M28 -40 L47 -68 L66 -40 Z M-30 -18 L0 -56 L30 -18 Z" }),
        h.path.attrs({ d: "M-16 50 V22 a16 16 0 0 1 32 0 V50" })
      )
  )
}

const TokenMark = <M>(h: Html.H<M>, token: RoadToken, at: Point, r: number, key: string) => {
  const s = (r * 1.1) / 24
  return h.g
    .key(key)
    .class("transition-transform duration-300 ease-out motion-reduce:transition-none")
    .style({ transform: `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)` })
    .children(
      h.g.children(
        token.current &&
          h.circle.class("motion-safe:animate-pulse").attrs({
            r: (r * 1.36).toFixed(1),
            fill: RoadScene.glow,
            stroke: RoadScene.ink,
            "stroke-width": "3"
          }),
        h.circle.attrs({ r: r.toFixed(1), fill: token.color, stroke: RoadScene.ink, "stroke-width": "4" }),
        h.path.attrs({
          d: IconPaths[token.icon],
          transform: `translate(${(-12 * s).toFixed(1)} ${(-12 * s).toFixed(1)}) scale(${s.toFixed(3)})`,
          fill: "none",
          stroke: RoadScene.card,
          "stroke-width": "2.6",
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        })
      )
    )
}

export const RoadBoard = <M>(h: Html.H<M>, options: RoadBoardOptions<M>) => {
  const { layout, level } = options
  const g = roadGeometry(layout, level.squares, options.perLine)
  const small = Math.min(g.cellW, g.cellH)
  const inset = small * 0.07
  const font = small * (level.squares >= 100 ? 0.4 : 0.44)
  const tokenR = small * 0.2
  const sideways = g.cellW >= g.cellH * 1.6
  const route = [g.start, ...g.centers, g.castle]
  const roadPath = route.map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`).join(" ")
  const tokenAt = (position: number): Point => {
    if (position > level.squares) {
      return { x: g.castle.x, y: g.castle.y + g.castleH * 0.38 }
    }
    if (position <= 0) {
      return { x: g.start.x, y: g.start.y + Math.min(g.cellH, startRoom) * 0.12 }
    }
    const center = pointOf(g, position)
    return { x: center.x, y: center.y + g.cellH * 0.25 }
  }
  const spread = (at: Point, position: number, index: number): Point => {
    const sign = index === 0 ? -1 : 1
    if (position <= 0 || position > level.squares) {
      return { x: at.x + sign * tokenR * 1.1, y: at.y }
    }
    return sideways
      ? { x: at.x + sign * g.cellW * 0.32, y: at.y - g.cellH * 0.35 }
      : { x: at.x + sign * tokenR * 1.1, y: at.y }
  }
  const squareButton = (square: number, at: Point, w: number, hgt: number) =>
    h.button
      .key(`sq-${square}`)
      .class(
        "absolute rounded-xl bg-transparent focus-visible:outline-4 focus-visible:outline-sky",
        options.active ? "cursor-pointer" : "pointer-events-none"
      )
      .style({
        left: pct(at.x - w / 2, g.width),
        top: pct(at.y - hgt / 2, g.height),
        width: pct(w, g.width),
        height: pct(hgt, g.height)
      })
      .attrs({
        type: "button",
        "aria-label": square > level.squares ? options.castleLabel : options.squareLabel(square)
      })
      .disabled(!options.active)
      .on("click", options.onSquare(square))
  return h.div
    .key(layout)
    .class(
      "relative max-w-full max-h-full overflow-hidden border-4 border-ink rounded-5xl shadow-hard-5 bg-leaf compact:rounded-3xl compact:shadow-hard-3",
      layout === "wide" ? "tall:hidden" : "hidden tall:block"
    )
    .style({
      aspectRatio: `${g.width} / ${g.height}`,
      width: `min(100cqw, calc(100cqh * ${(g.width / g.height).toFixed(4)}))`
    })
    .children(
      h.svg
        .class("block size-full")
        .attrs({ viewBox: `0 0 ${g.width} ${g.height}`, role: "img", "aria-label": options.label })
        .children(
          g.sky > 0 &&
            h.rect.attrs({
              x: "0",
              y: "0",
              width: String(g.width),
              height: (g.sky + 18).toFixed(1),
              fill: RoadScene.sky
            }),
          g.sky > 0 &&
            h.g.attrs({ fill: "none", "stroke-width": (g.sky * 0.09).toFixed(1), opacity: "0.45" }).children(
              RoadSquareColors.map((color, index) => {
                const rx = g.width * 0.36 - index * g.sky * 0.09
                const ry = g.sky * 0.92 - index * g.sky * 0.09
                const cx = g.width / 2
                const cy = g.sky + 18 + g.cellH * 0.35
                return h.path.key(`arc-${index}`).attrs({
                  d: `M${(cx - rx).toFixed(1)} ${cy.toFixed(1)} A${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 1 ${(cx + rx).toFixed(1)} ${cy.toFixed(1)}`,
                  stroke: color
                })
              })
            ),
          g.sky > 0 &&
            h.g.attrs({ fill: RoadScene.card, stroke: RoadScene.ink, "stroke-width": "3" }).children(
              [
                { x: g.width * 0.14, y: g.sky * 0.3 },
                { x: g.width * 0.8, y: g.sky * 0.22 },
                { x: g.width * 0.52, y: g.sky * 0.12 }
              ].map((at, index) =>
                h.path.key(`cloud-${index}`).attrs({
                  d: `M${(at.x - 46).toFixed(1)} ${(at.y + 14).toFixed(1)} a20 20 0 0 1 10 -30 a26 26 0 0 1 46 -8 a22 22 0 0 1 36 20 a16 16 0 0 1 -6 18 Z`
                })
              )
            ),
          h.path.attrs({
            d: roadPath,
            fill: "none",
            stroke: RoadScene.pathEdge,
            "stroke-width": (small * 0.98).toFixed(1),
            "stroke-linejoin": "round",
            "stroke-linecap": "round"
          }),
          h.path.attrs({
            d: roadPath,
            fill: "none",
            stroke: RoadScene.path,
            "stroke-width": (small * 0.86).toFixed(1),
            "stroke-linejoin": "round",
            "stroke-linecap": "round"
          }),
          Castle(h, g.castle, g.castleW, g.castleH),
          h.g.attrs({ transform: `translate(${g.start.x} ${(g.start.y - small * 0.22).toFixed(1)})` }).children(
            h.path.attrs({
              d: "M-14 14 V-22 M-14 -22 L18 -12 L-14 -2",
              fill: RoadScene.flag,
              stroke: RoadScene.ink,
              "stroke-width": "4",
              "stroke-linejoin": "round",
              "stroke-linecap": "round"
            })
          ),
          level.jumps.map((square) => {
            const from = pointOf(g, square)
            const to = pointOf(g, Math.min(level.squares, square + level.jumpBy))
            const bend =
              layout === "wide"
                ? { x: (from.x + to.x) / 2, y: from.y - g.cellH * 0.2 }
                : { x: from.x + g.cellW * 0.6, y: (from.y + to.y) / 2 }
            return h.path.key(`jump-${square}`).attrs({
              d: `M${from.x} ${from.y} Q${bend.x} ${bend.y} ${to.x} ${to.y}`,
              fill: "none",
              stroke: RoadScene.jumpArrow,
              "stroke-width": "6",
              "stroke-dasharray": "4 12",
              "stroke-linecap": "round",
              opacity: "0.9"
            })
          }),
          g.centers.map((at, index) => {
            const square = index + 1
            const base = RoadSquareColors[index % RoadSquareColors.length] ?? RoadScene.card
            const splash = options.paint[index] ?? null
            const pot = level.pots.find((candidate) => candidate.square === square)
            const jump = level.jumps.some((candidate) => candidate === square)
            const glow = options.glow === square
            const missed = options.missed === square
            const w = g.cellW - inset * 2
            const hgt = g.cellH - inset * 2
            return h.g
              .key(missed ? `cell-${square}-miss-${options.missKey}` : `cell-${square}`)
              .attrs({ transform: `translate(${at.x} ${at.y})` })
              .children(
                h.g.class(missed ? "motion-safe:animate-[pulse_0.35s_ease-in-out_2]" : "").children(
                  glow &&
                    h.rect.attrs({
                      x: (-w / 2 - inset * 0.9).toFixed(1),
                      y: (-hgt / 2 - inset * 0.9).toFixed(1),
                      width: (w + inset * 1.8).toFixed(1),
                      height: (hgt + inset * 1.8).toFixed(1),
                      rx: (small * 0.2).toFixed(1),
                      fill: RoadScene.glow,
                      class: "motion-safe:animate-pulse"
                    }),
                  h.rect.attrs({
                    x: (-w / 2).toFixed(1),
                    y: (-hgt / 2).toFixed(1),
                    width: w.toFixed(1),
                    height: hgt.toFixed(1),
                    rx: (small * 0.16).toFixed(1),
                    fill: base,
                    stroke: missed ? RoadScene.miss : RoadScene.ink,
                    "stroke-width": missed ? "6" : "3.5"
                  }),
                  splash !== null &&
                    h.path.attrs({
                      d: blob(small * 0.34, square),
                      fill: splash,
                      opacity: "0.8",
                      transform: `translate(0 ${(-g.cellH * 0.1).toFixed(1)})`
                    }),
                  pot !== undefined &&
                    h.g
                      .attrs({
                        transform: `translate(${(-w / 2 + small * 0.16).toFixed(1)} ${(-hgt / 2 + small * 0.16).toFixed(1)})`
                      })
                      .children(
                        h.circle.attrs({
                          r: (small * 0.13).toFixed(1),
                          fill: RoadPigmentColors[pot.pigment],
                          stroke: RoadScene.ink,
                          "stroke-width": "2.5"
                        })
                      ),
                  jump &&
                    h.g
                      .attrs({
                        transform: `translate(${(w / 2 - small * 0.2).toFixed(1)} ${(-hgt / 2 + small * 0.02).toFixed(1)})`
                      })
                      .children(
                        h.rect.attrs({
                          x: (-small * 0.24).toFixed(1),
                          y: (-small * 0.12).toFixed(1),
                          width: (small * 0.48).toFixed(1),
                          height: (small * 0.26).toFixed(1),
                          rx: (small * 0.13).toFixed(1),
                          fill: RoadScene.jumpArrow,
                          stroke: RoadScene.ink,
                          "stroke-width": "2"
                        }),
                        h.svgText
                          .attrs({
                            x: "0",
                            y: (small * 0.07).toFixed(1),
                            "text-anchor": "middle",
                            "font-size": (small * 0.18).toFixed(1),
                            "font-weight": "800",
                            fill: RoadScene.card
                          })
                          .children("+10")
                      ),
                  h.svgText
                    .class("font-display")
                    .attrs({
                      x: "0",
                      y: (-g.cellH * 0.1 + font * 0.36).toFixed(1),
                      "text-anchor": "middle",
                      "font-size": font.toFixed(1),
                      "font-weight": "800",
                      fill: RoadScene.number,
                      stroke: RoadScene.numberHalo,
                      "stroke-width": (font * 0.16).toFixed(1),
                      "paint-order": "stroke"
                    })
                    .children(String(square))
                )
              )
          }),
          options.tokens.map((token, index) =>
            TokenMark(h, token, spread(tokenAt(token.position), token.position, index), tokenR, `token-${index}`)
          )
        ),
      g.centers.map((at, index) => squareButton(index + 1, at, g.cellW, g.cellH)),
      squareButton(level.squares + 1, g.castle, g.castleW, g.castleH)
    )
}
