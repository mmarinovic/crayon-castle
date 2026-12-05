import type { Html } from "@effect/ui/html"
import { QuiltCloth, QuiltSpools } from "../../../constants/neighbor-quilt.ts"
import { brokenLinks, clashes, patchCenter, seamsOf } from "../../../engine/neighbor-quilt.ts"
import type { Quilt, QuiltHint } from "../../../engine/neighbor-quilt.ts"
import { animate } from "../../../components/game-kit/motion.ts"
import { Ink } from "../../../constants/brand.ts"

export const spoolInk = (spool: number | null | undefined): string =>
  spool === null || spool === undefined ? QuiltCloth.linen : (QuiltSpools[spool]?.ink ?? QuiltCloth.linen)

export const spoolShade = (spool: number | null | undefined): string =>
  spool === null || spool === undefined ? QuiltCloth.linenDots : (QuiltSpools[spool]?.shade ?? Ink)

export interface QuiltViewOptions<M> {
  readonly quilt: Quilt
  readonly colors: ReadonlyArray<number | null>
  readonly hint: QuiltHint | null
  readonly wiggled: number | null
  readonly wiggles: number
  readonly stitched: number | null
  readonly stitches: number
  readonly sewn: boolean
  readonly onPatch: ((patch: number) => M) | null
  readonly label: string
  readonly patchLabel: (patch: number) => string
}

const cellsOf = (quilt: Quilt, patch: number): Array<readonly [number, number]> =>
  quilt.cells.flatMap((owner, cell) =>
    owner === patch ? [[cell % quilt.columns, Math.floor(cell / quilt.columns)] as const] : []
  )

const Patch = <M>(h: Html.H<M>, options: QuiltViewOptions<M>, patch: number) => {
  const quilt = options.quilt
  const color = options.colors[patch] ?? null
  const given = quilt.given[patch] !== null && quilt.given[patch] !== undefined
  const [cx, cy] = patchCenter(quilt, patch)
  const cells = cellsOf(quilt, patch)
  const wiggling = options.wiggled === patch && options.wiggles > 0
  const base = h.g.key(`patch-${patch}-${wiggling ? options.wiggles : 0}`).style({
    transformBox: "fill-box",
    transformOrigin: "center",
    cursor: options.onPatch === null ? "default" : "pointer"
  })
  const interactive =
    options.onPatch === null
      ? base
      : base.attrs({ role: "button", "aria-label": options.patchLabel(patch) }).on("click", options.onPatch(patch))
  const shaped = wiggling ? interactive.onMount(animate("wiggle")) : interactive
  return shaped.children(
    cells.map(([x, y]) =>
      h.rect.key(`cell-${x}-${y}`).attrs({
        x: String(x - 0.01),
        y: String(y - 0.01),
        width: "1.02",
        height: "1.02",
        fill: spoolInk(color)
      })
    ),
    h.path.attrs({
      d: cells
        .map(
          ([x, y]) => `M${x + 0.15} ${y + 0.85}L${x + 0.85} ${y + 0.15}M${x + 0.5} ${y + 0.95}L${x + 0.95} ${y + 0.5}`
        )
        .join(""),
      stroke: color === null ? QuiltCloth.linenDots : "rgba(255,255,255,0.28)",
      "stroke-width": "0.045",
      "stroke-linecap": "round",
      fill: "none"
    }),
    given &&
      h.g.key("button").children(
        h.circle.attrs({
          cx: String(cx),
          cy: String(cy),
          r: "0.24",
          fill: spoolShade(color),
          stroke: Ink,
          "stroke-width": "0.05"
        }),
        [
          [-0.07, -0.07],
          [0.07, -0.07],
          [-0.07, 0.07],
          [0.07, 0.07]
        ].map(([dx = 0, dy = 0], index) =>
          h.circle.key(`hole-${index}`).attrs({ cx: String(cx + dx), cy: String(cy + dy), r: "0.032", fill: Ink })
        )
      )
  )
}

const Hint = <M>(h: Html.H<M>, quilt: Quilt, hint: QuiltHint) => {
  const [cx, cy] = patchCenter(quilt, hint.patch)
  return h.g
    .key(`hint-${hint.patch}-${hint.color}`)
    .attrs({ "pointer-events": "none", "data-hint": String(hint.patch) })
    .children(
      h.circle
        .class("motion-safe:animate-ping")
        .style({ transformBox: "fill-box", transformOrigin: "center" })
        .attrs({
          cx: String(cx),
          cy: String(cy),
          r: "0.34",
          fill: "none",
          stroke: QuiltCloth.stitch,
          "stroke-width": "0.1"
        }),
      h.circle.attrs({
        cx: String(cx),
        cy: String(cy),
        r: "0.26",
        fill: spoolInk(hint.color),
        stroke: Ink,
        "stroke-width": "0.07"
      })
    )
}

export const QuiltView = <M>(h: Html.H<M>, options: QuiltViewOptions<M>) => {
  const quilt = options.quilt
  const clashing = new Set(clashes(quilt, options.colors).map(([a, b]) => `${a}-${b}`))
  const broken = new Set(brokenLinks(quilt, options.colors).map(([a, b]) => `${a}-${b}`))
  const seams = seamsOf(quilt)
  const pad = 0.3
  const svg = h.svg
    .key(`quilt-${options.sewn ? "sewn" : "open"}`)
    .attrs({
      viewBox: `${-pad} ${-pad} ${quilt.columns + pad * 2} ${quilt.rows + pad * 2}`,
      role: "group",
      "aria-label": options.label
    })
    .class("block w-full h-auto drop-shadow-[5px_5px_0_var(--color-ink)] select-none")
  return (options.sewn ? svg.onMount(animate("billow")) : svg).children(
    h.rect.attrs({
      x: String(-pad + 0.06),
      y: String(-pad + 0.06),
      width: String(quilt.columns + pad * 2 - 0.12),
      height: String(quilt.rows + pad * 2 - 0.12),
      rx: "0.32",
      fill: QuiltCloth.tableEdge,
      stroke: Ink,
      "stroke-width": "0.08"
    }),
    h.rect.attrs({
      x: String(-pad + 0.2),
      y: String(-pad + 0.2),
      width: String(quilt.columns + pad * 2 - 0.4),
      height: String(quilt.rows + pad * 2 - 0.4),
      rx: "0.22",
      fill: "none",
      stroke: QuiltCloth.linen,
      "stroke-width": "0.04",
      "stroke-dasharray": "0.12 0.1"
    }),
    Array.from({ length: quilt.patches }, (_, patch) => Patch(h, options, patch)),
    seams.map((seam) => {
      const key = `${seam.a}-${seam.b}`
      const first = options.colors[seam.a]
      const second = options.colors[seam.b]
      const closed =
        first !== null && first !== undefined && second !== null && second !== undefined && first !== second
      const fresh = closed && options.stitched !== null && (seam.a === options.stitched || seam.b === options.stitched)
      const clash = clashing.has(key)
      const stitch = h.path.key(`stitch-${key}-${fresh ? options.stitches : 0}`).attrs({
        d: seam.path,
        stroke: QuiltCloth.stitch,
        "stroke-width": "0.07",
        "stroke-dasharray": "0.14 0.1",
        "stroke-linecap": "round",
        fill: "none",
        "pointer-events": "none"
      })
      return h.g
        .key(`seam-${key}`)
        .attr("pointer-events", "none")
        .children(
          clash &&
            h.path.key("glow").class("motion-safe:animate-pulse").attrs({
              d: seam.path,
              stroke: QuiltCloth.clash,
              "stroke-width": "0.3",
              "stroke-linecap": "round",
              "stroke-opacity": "0.7",
              fill: "none"
            }),
          h.path.key("seam").attrs({
            d: seam.path,
            stroke: clash ? QuiltCloth.clash : Ink,
            "stroke-width": clash ? "0.12" : "0.08",
            "stroke-linecap": "round",
            fill: "none"
          }),
          closed && (fresh ? stitch.onMount(animate("zip", 0, 700)) : stitch)
        )
    }),
    h.rect.attrs({
      x: "0",
      y: "0",
      width: String(quilt.columns),
      height: String(quilt.rows),
      rx: "0.08",
      fill: "none",
      stroke: Ink,
      "stroke-width": "0.1",
      "pointer-events": "none"
    }),
    quilt.links.map(([a, b]) => {
      const [ax, ay] = patchCenter(quilt, a)
      const [bx, by] = patchCenter(quilt, b)
      const bad = broken.has(`${a}-${b}`)
      const lift = Math.max(0.8, Math.hypot(bx - ax, by - ay) * 0.3)
      const mx = (ax + bx) / 2
      const my = (ay + by) / 2 - lift
      return h.g
        .key(`link-${a}-${b}`)
        .attr("pointer-events", "none")
        .children(
          h.path.attrs({
            d: `M${ax} ${ay}Q${mx} ${my} ${bx} ${by}`,
            stroke: Ink,
            "stroke-width": "0.13",
            "stroke-linecap": "round",
            fill: "none",
            "stroke-opacity": "0.55"
          }),
          h.path.attrs({
            d: `M${ax} ${ay}Q${mx} ${my} ${bx} ${by}`,
            stroke: bad ? QuiltCloth.clash : QuiltCloth.thread,
            "stroke-width": "0.08",
            "stroke-linecap": "round",
            "stroke-dasharray": bad ? "0.08 0.12" : "none",
            fill: "none"
          }),
          [
            [ax, ay],
            [bx, by]
          ].map(([x = 0, y = 0], index) =>
            h.circle.key(`knot-${index}`).attrs({
              cx: String(x),
              cy: String(y),
              r: "0.17",
              fill: QuiltCloth.thread,
              stroke: Ink,
              "stroke-width": "0.06"
            })
          )
        )
    }),
    options.hint !== null && Hint(h, quilt, options.hint)
  )
}
