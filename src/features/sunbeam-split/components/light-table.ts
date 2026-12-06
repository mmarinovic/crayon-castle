import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { lightColor, SunbeamStage } from "../../../constants/sunbeam-split.ts"
import { filterColor, isTappable, lightBits, lightName } from "../../../engine/sunbeam-split.ts"
import type { Board, Piece, Trace } from "../../../engine/sunbeam-split.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { White } from "../../../constants/basic-colors.ts"
import { AppConfig } from "../../../config.ts"

const Cell = 100
const Half = Cell / 2
const dx = [0, 1, 0, -1] as const
const dy = [-1, 0, 1, 0] as const

export interface LightTableOptions<M> {
  readonly board: Board
  readonly states: ReadonlyArray<number>
  readonly lit: Trace
  readonly hint: number | null
  readonly fresh: boolean
  readonly demo: boolean
  readonly solved: boolean
  readonly round: number
  readonly onTap: (index: number) => M
}

const centerOf = (piece: { readonly x: number; readonly y: number }) => ({
  cx: piece.x * Cell + Half,
  cy: piece.y * Cell + Half
})

const beamPath = (lit: Trace, color: number): string =>
  lit.halves
    .filter((half) => half.color === color)
    .map((half) => {
      const { cx, cy } = centerOf(half)
      return `M${cx} ${cy}L${cx + dx[half.side] * Half} ${cy + dy[half.side] * Half}`
    })
    .join("")

const Beams = <M>(h: Html.H<M>, lit: Trace) => {
  const colors = [...new Set(lit.halves.map((half) => half.color))].sort((a, b) => a - b)
  const layers = [
    { width: 46, opacity: 0.18 },
    { width: 24, opacity: 0.38 },
    { width: 11, opacity: 1 }
  ]
  return h.g.class("isolate").children(
    layers.map((layer, depth) =>
      h.g
        .key(`layer-${depth}`)
        .class(depth === 0 && "motion-safe:animate-pulse")
        .children(
          colors.map((color) =>
            h.path
              .key(`beam-${depth}-${color}`)
              .class("mix-blend-screen")
              .attrs({
                d: beamPath(lit, color),
                fill: "none",
                stroke: lightColor(color),
                "stroke-width": String(layer.width),
                "stroke-linecap": "round",
                "stroke-linejoin": "round",
                "stroke-opacity": String(layer.opacity)
              })
          )
        )
    )
  )
}

const Lamp = <M>(h: Html.H<M>, piece: Piece) =>
  h.g.attr("transform", `rotate(${(piece.dir ?? 1) * 90})`).children(
    h.circle.attrs({ r: "44", fill: lightColor(piece.color ?? 7), opacity: "0.28" }),
    h.rect.attrs({ x: "-15", y: "-47", width: "30", height: "22", rx: "6", fill: SunbeamStage.lampEdge }),
    h.circle.attrs({ r: "31", fill: SunbeamStage.lampBody, stroke: SunbeamStage.lampEdge, "stroke-width": "6" }),
    h.circle.attrs({
      r: "17",
      fill: lightColor(piece.color ?? 7),
      stroke: SunbeamStage.lampEdge,
      "stroke-width": "3"
    }),
    h.circle.attrs({ cx: "-6", cy: "-6", r: "5", fill: White, opacity: "0.85" })
  )

const Bar = <M>(h: Html.H<M>, tilt: number, glass: boolean) =>
  h.g
    .class("transition-transform duration-300 ease-out motion-reduce:transition-none")
    .style({ transform: `rotate(${tilt === 0 ? -45 : 45}deg)`, transformOrigin: "0 0" })
    .children(
      h.rect.attrs({
        x: "-46",
        y: "-9",
        width: "92",
        height: "18",
        rx: "9",
        fill: glass ? SunbeamStage.glass : SunbeamStage.silver,
        "fill-opacity": glass ? "0.4" : "1",
        stroke: glass ? SunbeamStage.silver : SunbeamStage.silverEdge,
        "stroke-width": "4",
        "stroke-dasharray": glass ? "10 7" : "none"
      }),
      h.line.attrs({
        x1: "-36",
        y1: "-3",
        x2: "36",
        y2: "-3",
        stroke: White,
        "stroke-width": "3",
        "stroke-linecap": "round",
        opacity: glass ? "0.6" : "0.9"
      })
    )

const Prism = <M>(h: Html.H<M>) =>
  h.g.children(
    h.polygon.attrs({
      points: "0,-40 38,30 -38,30",
      fill: SunbeamStage.glass,
      "fill-opacity": "0.3",
      stroke: SunbeamStage.silver,
      "stroke-width": "5",
      "stroke-linejoin": "round"
    }),
    [1, 2, 4].map((light, index) =>
      h.line.key(`stripe-${light}`).attrs({
        x1: String(-14 + index * 14),
        y1: "22",
        x2: String(-6 + index * 6),
        y2: "-12",
        stroke: lightColor(light),
        "stroke-width": "5",
        "stroke-linecap": "round",
        opacity: "0.9"
      })
    )
  )

const Filter = <M>(h: Html.H<M>, color: number) =>
  h.g.children(
    h.circle.class("transition-[fill] duration-300 motion-reduce:transition-none").attrs({
      r: "34",
      fill: lightColor(color),
      "fill-opacity": "0.6",
      stroke: SunbeamStage.silver,
      "stroke-width": "6"
    }),
    h.path.attrs({
      d: "M -20 -16 A 24 24 0 0 1 4 -26",
      fill: "none",
      stroke: White,
      "stroke-width": "5",
      "stroke-linecap": "round",
      opacity: "0.8"
    })
  )

const Shutter = <M>(h: Html.H<M>, closed: boolean) =>
  h.g.children(
    h.rect.attrs({
      x: "-6",
      y: "-44",
      width: "12",
      height: "88",
      rx: "6",
      fill: SunbeamStage.stoneDark,
      opacity: "0.6"
    }),
    h.g
      .class("transition-transform duration-300 ease-out motion-reduce:transition-none")
      .style({
        transform: closed ? "translate(0px, 0px)" : "translate(30px, -30px) scale(0.42)",
        transformOrigin: "0 0"
      })
      .children(
        h.rect.attrs({
          x: "-30",
          y: "-36",
          width: "60",
          height: "72",
          rx: "10",
          fill: SunbeamStage.wood,
          stroke: SunbeamStage.woodDark,
          "stroke-width": "5"
        }),
        h.path.attrs({
          d: "M -16 -18 Q 0 -8 16 -18 M -16 4 Q 0 14 16 4",
          fill: "none",
          stroke: SunbeamStage.woodDark,
          "stroke-width": "3",
          "stroke-linecap": "round",
          opacity: "0.7"
        })
      )
  )

const Wall = <M>(h: Html.H<M>) =>
  h.g.children(
    h.rect.attrs({
      x: "-42",
      y: "-42",
      width: "84",
      height: "84",
      rx: "16",
      fill: SunbeamStage.stone,
      stroke: SunbeamStage.stoneDark,
      "stroke-width": "5"
    }),
    h.path.attrs({
      d: "M -42 0 H 42 M -8 -42 V 0 M 14 0 V 42",
      stroke: SunbeamStage.stoneDark,
      "stroke-width": "4",
      opacity: "0.7"
    })
  )

const gemShape = "-22,-30 22,-30 34,-10 0,32 -34,-10"

const Gem = <M>(h: Html.H<M>, piece: Piece, got: number, key: string) => {
  const want = piece.color ?? 7
  const done = got === want
  const parts = lightBits(want)
  return h.g
    .class("tall:-rotate-90")
    .style({ transformOrigin: "0 0" })
    .children(
      done &&
        h.circle
          .key(`halo-${key}`)
          .class("motion-safe:animate-pulse")
          .attrs({ r: "48", fill: lightColor(want), opacity: "0.45" }),
      h.circle.attrs({
        r: "44",
        fill: "none",
        stroke: lightColor(want),
        "stroke-width": done ? "4" : "6",
        "stroke-dasharray": done ? "none" : "9 8",
        opacity: done ? "0.9" : "0.85"
      }),
      h.polygon.class("transition-[fill] duration-300 motion-reduce:transition-none").attrs({
        points: gemShape,
        fill: lightColor(got === 0 ? want : got),
        "fill-opacity": got === 0 ? String(AppConfig.sunbeamSplit.idleGemOpacity) : "1",
        stroke: SunbeamStage.ink,
        "stroke-width": "5",
        "stroke-linejoin": "round"
      }),
      h.path.attrs({
        d: "M -34 -10 H 34 M -22 -30 L -10 -10 L 0 32 M 22 -30 L 10 -10 L 0 32",
        fill: "none",
        stroke: SunbeamStage.ink,
        "stroke-width": "2.5",
        opacity: got === 0 ? "0.6" : "0.35"
      }),
      parts.length > 1 &&
        h.g.children(
          parts.map((bit, index) =>
            h.circle.key(`need-${bit}`).attrs({
              cx: String((index - (parts.length - 1) / 2) * 15),
              cy: "-41",
              r: "6.5",
              fill: (got & bit) !== 0 ? lightColor(bit) : SunbeamStage.gemIdle,
              stroke: lightColor(bit),
              "stroke-width": "3"
            })
          )
        )
    )
}

const PieceArt = <M>(h: Html.H<M>, piece: Piece, state: number, got: number, key: string) => {
  switch (piece.kind) {
    case "lamp":
      return Lamp(h, piece)
    case "mirror":
      return Bar(h, state, false)
    case "splitter":
      return Bar(h, state, true)
    case "prism":
      return Prism(h)
    case "filter":
      return Filter(h, filterColor(piece, state))
    case "shutter":
      return Shutter(h, state === 1)
    case "wall":
      return Wall(h)
    case "gem":
      return Gem(h, piece, got, key)
  }
}

const colorWord = (text: Text, light: number): string => text.strings.games["sunbeam-split"].colors[lightName(light)]

const pieceLabel = (text: Text, piece: Piece, state: number, got: number): string => {
  const strings = text.strings.games["sunbeam-split"]
  switch (piece.kind) {
    case "lamp":
      return fill(strings.pieces.lamp, { color: colorWord(text, piece.color ?? 7) })
    case "filter":
      return fill(strings.pieces.filter, { color: colorWord(text, filterColor(piece, state)) })
    case "shutter":
      return state === 1 ? strings.pieces.shutter : strings.pieces.shutterOpen
    case "gem": {
      const want = piece.color ?? 7
      const color = colorWord(text, want)
      return got === want
        ? fill(strings.gemLit, { color })
        : fill(strings.gemGets, { color, light: colorWord(text, got) })
    }
    default:
      return strings.pieces[piece.kind]
  }
}

export const LightTable = <M>(h: Html.H<M>, options: LightTableOptions<M>, text: Text) => {
  const { board, states, lit } = options
  const width = board.cols * Cell
  const height = board.rows * Cell
  const firstTappable = board.pieces.findIndex(isTappable)
  return h.div
    .class(
      "absolute left-1/2 top-1/2 -translate-1/2 w-(--wide) tall:w-(--tall) tall:rotate-90 border-4 border-ink rounded-5xl shadow-hard-5 overflow-hidden select-none touch-manipulation compact:shadow-hard-3 compact:rounded-4xl"
    )
    .style({
      "--wide": `min(100cqw, calc(100cqh * ${board.cols / board.rows}))`,
      "--tall": `min(100cqh, calc(100cqw * ${board.cols / board.rows}))`,
      aspectRatio: `${board.cols} / ${board.rows}`,
      background: `radial-gradient(120% 120% at 50% 30%, ${SunbeamStage.velvet} 0%, ${SunbeamStage.velvetEdge} 100%)`
    })
    .attrs({ role: "group", "aria-label": text.strings.games["sunbeam-split"].board })
    .children(
      h.svg
        .class("absolute inset-0 size-full")
        .attrs({ viewBox: `0 0 ${width} ${height}`, "aria-hidden": "true" })
        .children(
          h.g.children(
            Array.from({ length: board.cols * board.rows }, (_, index) => {
              const x = index % board.cols
              const y = Math.floor(index / board.cols)
              return h.circle
                .key(`dot-${index}`)
                .attrs({ cx: String(x * Cell + Half), cy: String(y * Cell + Half), r: "4", fill: SunbeamStage.dot })
            })
          ),
          Beams(h, lit),
          board.pieces.map((piece, index) => {
            const { cx, cy } = centerOf(piece)
            return h.g
              .key(`piece-${index}`)
              .attr("transform", `translate(${cx} ${cy})`)
              .children(PieceArt(h, piece, states[index] ?? 0, lit.gems[index] ?? 0, `${options.round}-${index}`))
          })
        ),
      board.pieces.map((piece, index) => {
        const got = lit.gems[index] ?? 0
        const tappable = isTappable(piece) && !options.solved
        const hinted = options.hint === index
        const place = {
          left: `${(piece.x / board.cols) * 100}%`,
          top: `${(piece.y / board.rows) * 100}%`,
          width: `${100 / board.cols}%`,
          height: `${100 / board.rows}%`
        }
        if (piece.kind === "gem") {
          return h.span
            .key(`gem-${index}`)
            .class("absolute grid place-items-center pointer-events-none")
            .style(place)
            .attrs({ role: "img", "aria-label": pieceLabel(text, piece, states[index] ?? 0, got) })
            .children(
              got === piece.color &&
                h.span
                  .key(`spark-${options.round}-${index}`)
                  .class("text-white motion-safe:animate-reveal-star motion-reduce:hidden")
                  .children(Icon(h, "sparkle", "size-12"))
            )
        }
        if (!tappable) {
          return null
        }
        return h.button
          .key(`tap-${index}`)
          .class(
            "group absolute grid place-items-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-sun"
          )
          .style(place)
          .attrs({ type: "button", "aria-label": pieceLabel(text, piece, states[index] ?? 0, got) })
          .on("click", options.onTap(index))
          .children(
            h.span.class(
              "absolute inset-[7%] rounded-full border-4 transition-transform duration-150 group-active:scale-90 motion-reduce:transition-none",
              hinted
                ? "border-sun motion-safe:animate-ping"
                : options.fresh
                  ? "border-dashed border-white/70 motion-safe:animate-pulse"
                  : "border-dashed border-white/25"
            ),
            (hinted || (options.demo && index === firstTappable)) &&
              h.span
                .class(
                  "absolute -top-1 -right-1 text-sun drop-shadow-[2px_2px_0_var(--color-ink)] motion-safe:animate-bounce"
                )
                .children(Icon(h, "sparkle", "size-8"))
          )
      })
    )
}
