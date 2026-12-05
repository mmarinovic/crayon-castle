import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import { findStory, StoryBadge, StoryGalleryMat, StoryInk, StoryPaper } from "../constants/story-strips.ts"
import type { ImageLoadFailed } from "../domain/errors.ts"
import { sceneMarkup, stripGrid } from "../engine/story-strips.ts"
import { loadImage } from "../platform/images.ts"

const config = AppConfig.storyStrips

const svgSource = (markup: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`

export const composeStrip = (
  storyId: string,
  blank: number,
  slots: number,
  drawing: HTMLCanvasElement
): Effect.Effect<HTMLCanvasElement, ImageLoadFailed> =>
  Effect.gen(function* () {
    const story = findStory(storyId)
    const cell = config.panelPixels
    const gap = config.stripGap
    const { cols, rows } = stripGrid(slots)
    const canvas = document.createElement("canvas")
    canvas.width = cols * cell + (cols + 1) * gap
    canvas.height = rows * cell + (rows + 1) * gap
    const ctx = canvas.getContext("2d")
    if (ctx === null) {
      return canvas
    }
    ctx.fillStyle = StoryGalleryMat
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    for (let slot = 0; slot < slots; slot++) {
      const x = gap + (slot % cols) * (cell + gap)
      const y = gap + Math.floor(slot / cols) * (cell + gap)
      const panel = story.panels[slot]
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(x, y, cell, cell, cell * 0.06)
      ctx.fillStyle = StoryPaper
      ctx.fill()
      ctx.clip()
      if (slot === blank || panel === undefined) {
        const side = Math.min(drawing.width, drawing.height)
        ctx.drawImage(drawing, (drawing.width - side) / 2, (drawing.height - side) / 2, side, side, x, y, cell, cell)
      } else {
        const image = yield* loadImage(svgSource(sceneMarkup(panel, StoryInk, cell)))
        ctx.drawImage(image, x, y, cell, cell)
      }
      ctx.restore()
      ctx.beginPath()
      ctx.roundRect(x, y, cell, cell, cell * 0.06)
      ctx.lineWidth = cell * 0.02
      ctx.strokeStyle = StoryInk
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x + cell * 0.1, y + cell * 0.1, cell * 0.065, 0, Math.PI * 2)
      ctx.fillStyle = StoryBadge
      ctx.fill()
      ctx.lineWidth = cell * 0.012
      ctx.stroke()
      ctx.fillStyle = StoryInk
      ctx.font = `700 ${Math.round(cell * 0.08)}px "Baloo 2", system-ui, sans-serif`
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      ctx.fillText(String(slot + 1), x + cell * 0.1, y + cell * 0.105)
    }
    return canvas
  })
