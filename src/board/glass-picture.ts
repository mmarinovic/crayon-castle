import { Effect } from "effect"
import { Ink } from "../constants/brand.ts"
import { GlassColors, GlassTexture } from "../constants/stained-glass.ts"
import type { Segment, WindowDesign } from "../engine/stained-glass.ts"
import { loadImage } from "../platform/images.ts"
import {
  archOutline,
  config,
  floorLines,
  glassOf,
  glowOf,
  lightOf,
  panesOf,
  patchOf,
  skyColors,
  sunAt,
  toScene,
  wallBricks,
  windowBox
} from "./glass-geometry.ts"
import type { Point, Polygon } from "../engine/geometry.ts"

export interface WindowPicture {
  readonly design: WindowDesign
  readonly segments: ReadonlyArray<Segment>
  readonly fills: ReadonlyArray<string | null>
  readonly sun: number
  readonly night: boolean
}

const trace = (context: CanvasRenderingContext2D, polygon: Polygon, shift: Point = { x: 0, y: 0 }) => {
  context.beginPath()
  polygon.forEach((point, index) => {
    if (index === 0) {
      context.moveTo(point.x + shift.x, point.y + shift.y)
    } else {
      context.lineTo(point.x + shift.x, point.y + shift.y)
    }
  })
  context.closePath()
}

const draw = (context: CanvasRenderingContext2D, picture: WindowPicture, texture: HTMLImageElement | null) => {
  const { width, height } = config.scene
  const floorY = config.light.floorY
  const panes = panesOf(picture.design, picture.segments)
  const arch = archOutline.map(toScene)
  const origin = { x: windowBox.x, y: windowBox.y }

  context.fillStyle = picture.night ? GlassColors.wallNight : GlassColors.stone
  context.fillRect(-200, 0, width + 400, floorY)
  context.strokeStyle = picture.night ? GlassColors.wallNightDark : GlassColors.stoneLine
  context.globalAlpha = 0.55
  context.lineWidth = 3
  for (const brick of wallBricks) {
    for (const shift of [-140, 0, 140]) {
      context.beginPath()
      context.roundRect(brick.x + 3 + shift, brick.y + 3, brick.width - 6, brick.height - 6, 10)
      context.stroke()
    }
  }
  context.globalAlpha = 1
  context.fillStyle = picture.night ? GlassColors.floorNight : GlassColors.floor
  context.fillRect(-200, floorY, width + 400, height - floorY)
  context.strokeStyle = GlassColors.floorLine
  context.globalAlpha = 0.6
  for (const [from, to] of floorLines()) {
    context.beginPath()
    context.moveTo(from.x === 0 ? -200 : from.x, from.y)
    context.lineTo(to.x === width ? width + 200 : to.x, to.y)
    context.stroke()
  }
  context.globalAlpha = 1
  context.fillStyle = picture.night ? GlassColors.wallNightDark : GlassColors.stoneDark
  context.fillRect(-200, floorY - 10, width + 400, 14)

  const sky = skyColors(picture.sun, picture.night)
  const skyFill = context.createLinearGradient(0, 14, 0, 180)
  skyFill.addColorStop(0, sky[1])
  skyFill.addColorStop(1, sky[0])
  context.beginPath()
  context.roundRect(16, 14, width - 32, 166, 34)
  context.fillStyle = skyFill
  context.fill()
  context.lineWidth = 6
  context.strokeStyle = Ink
  context.stroke()
  const sun = sunAt(picture.sun)
  context.beginPath()
  context.arc(sun.x, sun.y, config.sunRadius, 0, Math.PI * 2)
  context.fillStyle = picture.night ? GlassColors.moon : GlassColors.sun
  context.fill()
  context.lineWidth = 6
  context.strokeStyle = picture.night ? GlassColors.moonShade : GlassColors.sunRim
  context.stroke()

  context.save()
  context.beginPath()
  context.rect(-200, floorY, width + 400, height - floorY)
  context.clip()
  context.globalAlpha = picture.night ? config.patchOpacity.night : config.patchOpacity.day
  context.globalCompositeOperation = "screen"
  context.filter = "blur(5px)"
  panes.forEach((pane, index) => {
    trace(context, patchOf(pane, picture.sun))
    context.fillStyle = lightOf(picture.fills[index] ?? null)
    context.fill()
  })
  context.restore()

  trace(context, arch)
  context.lineJoin = "round"
  context.lineWidth = 46
  context.strokeStyle = picture.night ? GlassColors.wallNightDark : GlassColors.frameDark
  context.stroke()
  context.lineWidth = 34
  context.strokeStyle = picture.night ? GlassColors.wallNight : GlassColors.frame
  context.stroke()
  context.beginPath()
  context.roundRect(windowBox.x - 44, windowBox.y + windowBox.height - 2, windowBox.width + 88, 26, 8)
  context.fillStyle = picture.night ? GlassColors.wallNight : GlassColors.frame
  context.fill()
  context.lineWidth = 4
  context.strokeStyle = Ink
  context.stroke()

  context.save()
  trace(context, arch)
  context.clip()
  panes.forEach((pane, index) => {
    trace(context, pane, origin)
    context.fillStyle = glassOf(picture.fills[index] ?? null, picture.night)
    context.fill()
  })
  if (texture !== null) {
    const pattern = context.createPattern(texture, "repeat")
    if (pattern !== null) {
      context.globalCompositeOperation = "soft-light"
      context.globalAlpha = 0.7
      context.fillStyle = pattern
      context.fillRect(windowBox.x, windowBox.y, windowBox.width, windowBox.height)
    }
  }
  context.globalCompositeOperation = picture.night ? "multiply" : "screen"
  context.globalAlpha = picture.night ? 0.35 : glowOf(picture.sun, picture.night)
  context.fillStyle = picture.night ? GlassColors.dim : GlassColors.sunGlow
  context.fillRect(windowBox.x, windowBox.y, windowBox.width, windowBox.height)
  context.restore()

  context.lineJoin = "round"
  for (const [stroke, lineWidth] of [
    [GlassColors.lead, 9],
    [GlassColors.leadShine, 2.5]
  ] as const) {
    context.strokeStyle = stroke
    context.lineWidth = lineWidth
    for (const pane of panes) {
      trace(context, pane, origin)
      context.stroke()
    }
  }
  trace(context, arch)
  context.lineWidth = 6
  context.strokeStyle = Ink
  context.stroke()
}

export const renderWindow = (picture: WindowPicture, size: number): Effect.Effect<HTMLCanvasElement> =>
  loadImage(GlassTexture).pipe(
    Effect.orElseSucceed(() => null),
    Effect.map((texture) => {
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = size
      const context = canvas.getContext("2d")
      if (context !== null) {
        const scale = size / config.scene.height
        context.scale(scale, scale)
        context.translate((config.scene.height - config.scene.width) / 2, 0)
        draw(context, picture, texture)
      }
      return canvas
    })
  )
