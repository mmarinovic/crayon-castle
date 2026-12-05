import { Context, Effect, Layer, Schema } from "effect"
import { AppConfig } from "../config.ts"
import { OutlineInk } from "../constants/brand.ts"
import { DifferencePalette } from "../constants/puzzle-games.ts"
import { Stickers } from "../constants/stickers.ts"
import { ImageLoadFailed } from "../domain/errors.ts"
import { buildLineLayer } from "../engine/line-layer.ts"
import { labelRegions, matchRegions, meanColors, planDifferences } from "../engine/spot-the-difference.ts"
import { hexToRgb } from "../engine/color.ts"
import type { Rgb } from "../domain/coloring.ts"
import { canvasToBlob, loadImage } from "../platform/images.ts"
import { seededRandom } from "../engine/random.ts"

const DifferenceSpotSchema = Schema.Struct({
  kind: Schema.Literals(["recolor", "sticker"]),
  x: Schema.Number,
  y: Schema.Number,
  radius: Schema.Number
})

export const DifferenceSet = Schema.Struct({
  left: Schema.String,
  right: Schema.String,
  spots: Schema.Array(DifferenceSpotSchema)
})
export type DifferenceSet = typeof DifferenceSet.Type

export interface DifferenceRequest {
  readonly image: string
  readonly art: string
  readonly count: number
  readonly seed: number
}

const canvasOf = (
  size: number
): Effect.Effect<{ canvas: HTMLCanvasElement; context: CanvasRenderingContext2D }, ImageLoadFailed> =>
  Effect.suspend(() => {
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = size
    const context = canvas.getContext("2d", { willReadFrequently: true })
    if (context === null) {
      return Effect.fail(new ImageLoadFailed({ source: "canvas" }))
    }
    context.fillStyle = "#fff"
    context.fillRect(0, 0, size, size)
    return Effect.succeed({ canvas, context })
  })

const makeShowing =
  (shownUrls: Array<string>) =>
  ({ image, art, count, seed }: DifferenceRequest): Effect.Effect<DifferenceSet, ImageLoadFailed> =>
    Effect.gen(function* () {
      const config = AppConfig.spotTheDifference
      const size = config.size
      const [picture, lines] = yield* Effect.all([loadImage(image), loadImage(art)], { concurrency: 2 })
      const source = yield* canvasOf(size)
      source.context.drawImage(picture, 0, 0, size, size)
      const pixels = source.context.getImageData(0, 0, size, size)
      const lineCanvas = yield* canvasOf(size)
      lineCanvas.context.drawImage(lines, 0, 0, size, size)
      const { layer } = buildLineLayer(lineCanvas.context.getImageData(0, 0, size, size).data, size, OutlineInk)
      const map = labelRegions(layer.wall, size)
      const colors = meanColors(map, pixels.data)
      const random = seededRandom(seed)
      const plan = planDifferences(
        map,
        colors,
        DifferencePalette,
        {
          count,
          minArea: config.minArea,
          maxArea: config.maxArea,
          minSide: config.minSide,
          minGap: config.minGap,
          darkLimit: config.darkLimit,
          minColorDistance: config.minColorDistance,
          spotPadding: config.spotPadding,
          minRadius: config.minRadius,
          stickerSize: config.stickerSize,
          stickerCount: Stickers.length
        },
        random
      )
      const recolor = new Map<number, Rgb>(plan.recolors.map((change) => [change.region, hexToRgb(change.color)]))
      const shown = config.renderSize
      const scale = shown / size
      const sharp = yield* canvasOf(shown)
      sharp.context.drawImage(picture, 0, 0, shown, shown)
      const sharpPixels = sharp.context.getImageData(0, 0, shown, shown)
      const sharpLines = yield* canvasOf(shown)
      sharpLines.context.drawImage(lines, 0, 0, shown, shown)
      const sharpLayer = buildLineLayer(
        sharpLines.context.getImageData(0, 0, shown, shown).data,
        shown,
        OutlineInk
      ).layer
      const sharpMap = labelRegions(sharpLayer.wall, shown)
      const matched = matchRegions(map, sharpMap, [...recolor.keys()])
      const changed = new ImageData(new Uint8ClampedArray(sharpPixels.data), shown, shown)
      const data = changed.data
      for (let index = 0; index < sharpMap.labels.length; index++) {
        const source = matched.get(sharpMap.labels[index] ?? 0)
        const color = source === undefined ? undefined : recolor.get(source)
        if (color === undefined) {
          continue
        }
        const keep = (sharpLayer.alpha[index] ?? 0) / 255
        const offset = index * 4
        data[offset] = color.r * (1 - keep) + (data[offset] ?? 0) * keep
        data[offset + 1] = color.g * (1 - keep) + (data[offset + 1] ?? 0) * keep
        data[offset + 2] = color.b * (1 - keep) + (data[offset + 2] ?? 0) * keep
      }
      const right = yield* canvasOf(shown)
      right.context.putImageData(changed, 0, 0)
      const sticker = plan.sticker
      const stickerUrl = sticker === null ? undefined : Stickers[sticker.sticker]?.url
      if (sticker !== null && stickerUrl !== undefined) {
        const art = yield* loadImage(stickerUrl)
        const target = sticker.side === "left" ? sharp : right
        const side = config.stickerSize * scale
        target.context.drawImage(art, sticker.x * scale - side / 2, sticker.y * scale - side / 2, side, side)
      }
      const [leftBlob, rightBlob] = yield* Effect.all([
        canvasToBlob(sharp.canvas, "image/png"),
        canvasToBlob(right.canvas, "image/png")
      ]).pipe(Effect.mapError(() => new ImageLoadFailed({ source: "canvas" })))
      for (const url of shownUrls.splice(0)) {
        URL.revokeObjectURL(url)
      }
      const left = URL.createObjectURL(leftBlob)
      const rightUrl = URL.createObjectURL(rightBlob)
      shownUrls.push(left, rightUrl)
      return {
        left,
        right: rightUrl,
        spots: plan.spots.map((spot) => ({ kind: spot.kind, x: spot.x, y: spot.y, radius: spot.radius }))
      }
    })

export class DifferenceMaker extends Context.Service<
  DifferenceMaker,
  { make(request: DifferenceRequest): Effect.Effect<DifferenceSet, ImageLoadFailed> }
>()("play/DifferenceMaker") {
  static readonly layer = Layer.sync(DifferenceMaker, () => DifferenceMaker.of({ make: makeShowing([]) }))
}
