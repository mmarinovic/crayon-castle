import type { Html } from "@effect/ui/html"
import { GlassColors, MosaicScene } from "../../../constants/shape-mosaic.ts"
import { centroidOf, padBox, poseVertices } from "../../../engine/shape-mosaic.ts"
import type { Box, MosaicStage, Pose } from "../../../engine/shape-mosaic.ts"
import type { Point } from "../../../engine/geometry.ts"

export type PieceSpot = "tray" | "loose" | "placed" | "held"

export interface ScenePiece {
  readonly id: number
  readonly pose: Pose
  readonly spot: PieceSpot
  readonly scale: number
  readonly glass: number
  readonly selected: boolean
  readonly popKey: string | null
  readonly label: string
  readonly nudge: boolean
}

export interface MosaicSceneOptions {
  readonly layout: "wide" | "tall"
  readonly stage: MosaicStage
  readonly slots: ReadonlyArray<Pose>
  readonly lines: "all" | "some" | "none" | "free"
  readonly hintSlot: number | null
  readonly pieces: ReadonlyArray<ScenePiece>
  readonly glowing: boolean
  readonly label: string
  readonly trayLabel: string
}

const pointsOf = (points: ReadonlyArray<Point>): string =>
  points.map((point) => `${point.x.toFixed(3)},${point.y.toFixed(3)}`).join(" ")

const scaled = (points: ReadonlyArray<Point>, factor: number, dx = 0, dy = 0): ReadonlyArray<Point> => {
  const center = centroidOf(points)
  return points.map((point) => ({
    x: center.x + (point.x - center.x) * factor + dx,
    y: center.y + (point.y - center.y) * factor + dy
  }))
}

const glassOf = (index: number): string => GlassColors[index % GlassColors.length] ?? GlassColors[0]

const Glass = <M>(
  h: Html.H<M>,
  piece: ScenePiece,
  unit: number,
  options: { readonly glowing: boolean; readonly ghost: boolean }
) => {
  const vertices = scaled(poseVertices(piece.pose), piece.scale)
  const lift = piece.spot === "held"
  return h.g
    .key(`piece-${piece.id}`)
    .class(
      "cursor-grab",
      piece.nudge && "motion-safe:animate-pulse",
      piece.spot === "placed" && options.glowing && "cursor-pointer"
    )
    .attrs({ "data-piece": String(piece.id), role: "img", "aria-label": piece.label })
    .children(
      lift &&
        h.polygon.attrs({
          points: pointsOf(scaled(vertices, 1, unit * 1.4, unit * 1.8)),
          fill: MosaicScene.lead,
          "fill-opacity": "0.25"
        }),
      h.g
        .key(piece.popKey ?? "still")
        .class(piece.popKey !== null && "[transform-box:fill-box] origin-center motion-safe:animate-swirl")
        .children(
          h.polygon.attrs({
            points: pointsOf(vertices),
            fill: glassOf(piece.glass),
            "fill-opacity": options.glowing ? "0.96" : options.ghost ? "0.62" : "0.86",
            stroke: piece.selected ? MosaicScene.hint : MosaicScene.lead,
            "stroke-width": String(unit * (piece.selected ? 1.5 : 1)),
            "stroke-linejoin": "round",
            "stroke-dasharray": options.ghost ? `${unit * 2.2} ${unit * 1.2}` : "none"
          }),
          h.polygon.attrs({
            points: pointsOf(scaled(vertices, 0.38, -unit * 1.1, -unit * 1.1)),
            fill: MosaicScene.white,
            "fill-opacity": options.glowing ? "0.3" : "0.16",
            "pointer-events": "none"
          })
        )
    )
}

const Window = <M>(h: Html.H<M>, window: Box, unit: number, glowing: boolean, layout: string) => {
  const frame = padBox(window, unit * 2.4)
  return h.g.children(
    h.rect.attrs({
      x: String(frame.x),
      y: String(frame.y),
      width: String(frame.w),
      height: String(frame.h),
      rx: String(unit * 5),
      fill: MosaicScene.stone,
      stroke: MosaicScene.lead,
      "stroke-width": String(unit * 1.2)
    }),
    h.rect.attrs({
      x: String(window.x),
      y: String(window.y),
      width: String(window.w),
      height: String(window.h),
      rx: String(unit * 3),
      fill: glowing ? `url(#mosaic-light-${layout})` : MosaicScene.pane,
      stroke: MosaicScene.stoneDark,
      "stroke-width": String(unit * 0.8)
    })
  )
}

const Outline = <M>(h: Html.H<M>, slots: ReadonlyArray<Pose>, unit: number) => {
  const polygons = slots.map(poseVertices)
  return h.g.attr("pointer-events", "none").children(
    polygons.map((polygon, index) =>
      h.polygon.key(`edge-${index}`).attrs({
        points: pointsOf(polygon),
        fill: MosaicScene.outline,
        stroke: MosaicScene.outline,
        "stroke-width": String(unit * 1.6),
        "stroke-linejoin": "round"
      })
    ),
    polygons.map((polygon, index) =>
      h.polygon.key(`hole-${index}`).attrs({
        points: pointsOf(polygon),
        fill: MosaicScene.hole,
        stroke: MosaicScene.hole,
        "stroke-width": String(unit * 0.2)
      })
    )
  )
}

const InnerLines = <M>(h: Html.H<M>, slots: ReadonlyArray<Pose>, unit: number, some: boolean) =>
  h.g.attr("pointer-events", "none").children(
    slots.flatMap((slot, index) =>
      some && index % 2 === 1
        ? []
        : [
            h.polygon.key(`line-${index}`).attrs({
              points: pointsOf(poseVertices(slot)),
              fill: "none",
              stroke: MosaicScene.innerLine,
              "stroke-width": String(unit * 0.7),
              "stroke-dasharray": `${unit * 1.6} ${unit * 1.1}`,
              "stroke-linejoin": "round"
            })
          ]
    )
  )

const HintSlot = <M>(h: Html.H<M>, slot: Pose, unit: number) =>
  h.polygon.class("motion-safe:animate-pulse").attrs({
    points: pointsOf(poseVertices(slot)),
    fill: MosaicScene.hint,
    "fill-opacity": "0.45",
    stroke: MosaicScene.hint,
    "stroke-width": String(unit * 1.4),
    "stroke-linejoin": "round",
    "pointer-events": "none"
  })

const Tray = <M>(h: Html.H<M>, stage: MosaicStage, unit: number, label: string) => {
  const tray = padBox(stage.tray, unit * 1.5)
  return h.g.attrs({ role: "group", "aria-label": label }).children(
    h.rect.attrs({
      x: String(tray.x),
      y: String(tray.y),
      width: String(tray.w),
      height: String(tray.h),
      rx: String(unit * 4),
      fill: MosaicScene.tray,
      stroke: MosaicScene.lead,
      "stroke-width": String(unit * 0.9)
    }),
    stage.cells.map((cell, index) =>
      h.circle.key(`cell-${index}`).attrs({
        cx: String(cell.x),
        cy: String(cell.y),
        r: String(stage.cell * 0.42),
        fill: MosaicScene.trayEdge,
        "fill-opacity": "0.45"
      })
    )
  )
}

const TrayHit = <M>(h: Html.H<M>, piece: ScenePiece, stage: MosaicStage) =>
  h.circle.key(`hit-${piece.id}`).attrs({
    cx: String(piece.pose.x),
    cy: String(piece.pose.y),
    r: String(stage.cell * 0.48),
    fill: "transparent",
    "data-piece": String(piece.id)
  })

const Light = <M>(h: Html.H<M>, layout: string) =>
  h.defs.children(
    h.radialGradient
      .attrs({ id: `mosaic-light-${layout}`, cx: "50%", cy: "35%", r: "75%" })
      .children(
        h.stop.attrs({ offset: "0%", "stop-color": MosaicScene.white }),
        h.stop.attrs({ offset: "45%", "stop-color": MosaicScene.light }),
        h.stop.attrs({ offset: "100%", "stop-color": MosaicScene.sky })
      )
  )

const Rays = <M>(h: Html.H<M>, window: Box, unit: number) => {
  const center = { x: window.x + window.w / 2, y: window.y + window.h * 0.35 }
  const reach = Math.max(window.w, window.h)
  return h.g
    .class("motion-safe:animate-pulse")
    .attr("pointer-events", "none")
    .children(
      [0, 1, 2, 3, 4, 5, 6, 7].map((index) => {
        const angle = (index * Math.PI) / 4 + Math.PI / 8
        const spread = 0.12
        return h.polygon.key(`ray-${index}`).attrs({
          points: pointsOf([
            center,
            { x: center.x + Math.cos(angle - spread) * reach, y: center.y + Math.sin(angle - spread) * reach },
            { x: center.x + Math.cos(angle + spread) * reach, y: center.y + Math.sin(angle + spread) * reach }
          ]),
          fill: MosaicScene.white,
          "fill-opacity": "0.22"
        })
      }),
      h.circle.attrs({
        cx: String(center.x),
        cy: String(center.y),
        r: String(unit * 6),
        fill: MosaicScene.white,
        "fill-opacity": "0.5"
      })
    )
}

export const MosaicSceneView = <M>(h: Html.H<M>, options: MosaicSceneOptions) => {
  const { stage } = options
  const view = padBox(stage.view, Math.max(stage.view.w, stage.view.h) * 0.05)
  const unit = Math.max(view.w, view.h) / 160
  const byWhere = (spot: PieceSpot) => options.pieces.filter((piece) => piece.spot === spot)
  const hint = options.hintSlot === null ? undefined : options.slots[options.hintSlot]
  return h.svg
    .class("block size-full touch-none select-none")
    .attrs({
      viewBox: `${view.x} ${view.y} ${view.w} ${view.h}`,
      preserveAspectRatio: "xMidYMid meet",
      role: "group",
      "aria-label": options.label
    })
    .children(
      Light(h, options.layout),
      !options.glowing && Tray(h, stage, unit, options.trayLabel),
      Window(h, stage.window, unit, options.glowing, options.layout),
      options.glowing && Rays(h, stage.window, unit),
      options.lines !== "free" && Outline(h, options.slots, unit),
      (options.lines === "all" || options.lines === "some") &&
        InnerLines(h, options.slots, unit, options.lines === "some"),
      hint !== undefined && HintSlot(h, hint, unit),
      h.g.children(byWhere("placed").map((piece) => Glass(h, piece, unit, { glowing: options.glowing, ghost: false }))),
      h.g.children(byWhere("loose").map((piece) => Glass(h, piece, unit, { glowing: false, ghost: true }))),
      h.g.children(
        byWhere("tray").map((piece) =>
          h.g
            .key(`tray-${piece.id}`)
            .children(TrayHit(h, piece, stage), Glass(h, piece, unit, { glowing: false, ghost: false }))
        )
      ),
      h.g.children(byWhere("held").map((piece) => Glass(h, piece, unit, { glowing: false, ghost: false })))
    )
}
