import { Effect } from "effect"
import { OutlineInk } from "../constants/brand.ts"
import type { ImageLoadFailed } from "../domain/errors.ts"
import type { Picture } from "../domain/picture.ts"
import { loadImage } from "../platform/images.ts"
import { buildLineLayer } from "../engine/line-layer.ts"
import type { LineLayer } from "../engine/line-layer.ts"

export interface LineArt {
  readonly layer: LineLayer
  readonly overlay: ImageData
}

export const renderLineArt = (picture: Picture, size: number): Effect.Effect<LineArt, ImageLoadFailed> =>
  loadImage(picture.art).pipe(
    Effect.map((image) => {
      const scratch = document.createElement("canvas")
      scratch.width = scratch.height = size
      const context = scratch.getContext("2d", { willReadFrequently: true })!
      context.drawImage(image, 0, 0, size, size)
      const { layer, overlay } = buildLineLayer(context.getImageData(0, 0, size, size).data, size, OutlineInk)
      return { layer, overlay: new ImageData(overlay, size, size) }
    })
  )
