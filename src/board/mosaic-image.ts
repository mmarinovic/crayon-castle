import { Effect } from "effect"
import { GlassColors, MosaicScene } from "../constants/shape-mosaic.ts"
import { boxOf, padBox, poseVertices } from "../engine/shape-mosaic.ts"
import type { Pose } from "../engine/shape-mosaic.ts"
import type { Point } from "../engine/geometry.ts"

export interface MosaicPane {
  readonly pose: Pose
  readonly glass: number
}

const trace = (context: CanvasRenderingContext2D, points: ReadonlyArray<Point>, map: (point: Point) => Point) => {
  context.beginPath()
  points.forEach((point, index) => {
    const at = map(point)
    if (index === 0) {
      context.moveTo(at.x, at.y)
    } else {
      context.lineTo(at.x, at.y)
    }
  })
  context.closePath()
}

export const renderMosaic = (panes: ReadonlyArray<MosaicPane>, size: number): Effect.Effect<HTMLCanvasElement> =>
  Effect.sync(() => {
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = size
    const context = canvas.getContext("2d")
    if (context === null || panes.length === 0) {
      return canvas
    }
    const polygons = panes.map((pane) => poseVertices(pane.pose))
    const box = boxOf(polygons.flat())
    const side = Math.max(box.w, box.h)
    const frame = padBox(
      { x: box.x + box.w / 2 - side / 2, y: box.y + box.h / 2 - side / 2, w: side, h: side },
      side * 0.14
    )
    const scale = size / frame.w
    const map = (point: Point): Point => ({ x: (point.x - frame.x) * scale, y: (point.y - frame.y) * scale })
    context.fillStyle = MosaicScene.stone
    context.fillRect(0, 0, size, size)
    const inset = size * 0.045
    const light = context.createRadialGradient(size / 2, size * 0.35, 0, size / 2, size * 0.4, size * 0.75)
    light.addColorStop(0, MosaicScene.white)
    light.addColorStop(0.45, MosaicScene.light)
    light.addColorStop(1, MosaicScene.sky)
    context.fillStyle = light
    context.beginPath()
    context.roundRect(inset, inset, size - inset * 2, size - inset * 2, size * 0.04)
    context.fill()
    context.lineWidth = size * 0.012
    context.strokeStyle = MosaicScene.stoneDark
    context.stroke()
    context.lineJoin = "round"
    panes.forEach((pane, index) => {
      const polygon = polygons[index] ?? []
      trace(context, polygon, map)
      context.globalAlpha = 0.92
      context.fillStyle = GlassColors[pane.glass % GlassColors.length] ?? GlassColors[0]
      context.fill()
      context.globalAlpha = 1
      context.lineWidth = size * 0.011
      context.strokeStyle = MosaicScene.lead
      context.stroke()
      const cx = polygon.reduce((total, point) => total + point.x, 0) / Math.max(1, polygon.length)
      const cy = polygon.reduce((total, point) => total + point.y, 0) / Math.max(1, polygon.length)
      trace(
        context,
        polygon.map((point) => ({
          x: cx + (point.x - cx) * 0.5 - side * 0.01,
          y: cy + (point.y - cy) * 0.5 - side * 0.01
        })),
        map
      )
      context.globalAlpha = 0.3
      context.fillStyle = MosaicScene.white
      context.fill()
      context.globalAlpha = 1
    })
    return canvas
  })
