import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import { StickerOutline, StickerSheetBackground, StickerShadowColor } from "../constants/sticker-maker.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import {
  alphaBounds,
  alphaChannel,
  dilateAlpha,
  fitCentered,
  sheetPick,
  stickerSheetLayout
} from "../engine/sticker-maker.ts"
import { context2d } from "./canvas-context.ts"

const Settings = AppConfig.stickerMaker

const canvasOf = (
  width: number,
  height: number
): Effect.Effect<
  { readonly canvas: HTMLCanvasElement; readonly context: CanvasRenderingContext2D },
  CanvasContextUnavailable
> => {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  return context2d(canvas, { willReadFrequently: true }).pipe(Effect.map((context) => ({ canvas, context })))
}

export const stickerImage = (drawing: ImageData): Effect.Effect<string | null, CanvasContextUnavailable> =>
  Effect.gen(function* () {
    const bounds = alphaBounds(alphaChannel(drawing.data), drawing.width, drawing.height, Settings.alphaThreshold)
    if (!bounds) {
      return null
    }
    const source = yield* canvasOf(drawing.width, drawing.height)
    source.context.putImageData(drawing, 0, 0)
    const size = Settings.outputSize
    const place = fitCentered(bounds.width, bounds.height, size, Settings.padding)
    const art = yield* canvasOf(size, size)
    art.context.drawImage(
      source.canvas,
      bounds.x,
      bounds.y,
      bounds.width,
      bounds.height,
      place.x,
      place.y,
      place.width,
      place.height
    )
    const artPixels = art.context.getImageData(0, 0, size, size)
    const grown = dilateAlpha(alphaChannel(artPixels.data), size, size, Settings.outline, Settings.alphaThreshold)
    const outline = yield* canvasOf(size, size)
    const mask = outline.context.createImageData(size, size)
    for (let i = 0; i < grown.length; i++) {
      mask.data[i * 4] = StickerOutline.r
      mask.data[i * 4 + 1] = StickerOutline.g
      mask.data[i * 4 + 2] = StickerOutline.b
      mask.data[i * 4 + 3] = grown[i] ?? 0
    }
    outline.context.putImageData(mask, 0, 0)
    const result = yield* canvasOf(size, size)
    result.context.save()
    result.context.shadowColor = StickerShadowColor
    result.context.shadowBlur = Settings.shadowBlur
    result.context.shadowOffsetY = Settings.shadowOffset
    result.context.drawImage(outline.canvas, 0, 0)
    result.context.restore()
    result.context.drawImage(art.canvas, 0, 0)
    return result.canvas.toDataURL("image/png")
  })

export const stickerSheet = (
  images: ReadonlyArray<HTMLImageElement>
): Effect.Effect<string, CanvasContextUnavailable> =>
  Effect.gen(function* () {
    const sheet = Settings.sheet
    const page = yield* canvasOf(sheet.width, sheet.height)
    page.context.fillStyle = StickerSheetBackground
    page.context.fillRect(0, 0, sheet.width, sheet.height)
    const cells = stickerSheetLayout(sheet)
    const picks = sheetPick(images, cells.length)
    cells.forEach((cell, index) => {
      const image = picks[index]
      if (image) {
        page.context.drawImage(image, cell.x, cell.y, cell.width, cell.height)
      }
    })
    return page.canvas.toDataURL("image/png")
  })
