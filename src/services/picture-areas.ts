import { Context, Effect, Layer } from "effect"
import { AppConfig } from "../config.ts"
import { ImageLoadFailed } from "../domain/errors.ts"
import type { CanvasContextUnavailable, UnknownPicture } from "../domain/errors.ts"
import type { Picture } from "../domain/picture.ts"
import { renderLineArt } from "../board/line-art.ts"
import { areaColors, findAreas } from "../engine/color-by-number.ts"
import type { AreaLayout } from "../engine/color-by-number.ts"
import type { Rgb } from "../domain/coloring.ts"
import { loadImage } from "../platform/images.ts"
import { PictureCatalog } from "./picture-catalog.ts"
import type { PictureId } from "../domain/ids.ts"

export interface LoadedAreas {
  readonly picture: Picture
  readonly layout: AreaLayout
  readonly colors: ReadonlyArray<Rgb>
  readonly example: ImageData
}

const KeptPictures = 4

const examplePixels = (source: HTMLImageElement, size: number): Effect.Effect<ImageData, ImageLoadFailed> => {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = size
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) {
    return Effect.fail(new ImageLoadFailed({ source: source.src }))
  }
  context.fillStyle = "#fff"
  context.fillRect(0, 0, size, size)
  context.drawImage(source, 0, 0, size, size)
  return Effect.succeed(context.getImageData(0, 0, size, size))
}

const analyse = (picture: Picture) =>
  Effect.gen(function* () {
    const size = AppConfig.colorByNumber.size
    if (picture.example === null) {
      return yield* Effect.fail(new ImageLoadFailed({ source: picture.id }))
    }
    const [lineArt, image] = yield* Effect.all([renderLineArt(picture, size), loadImage(picture.example)], {
      concurrency: "unbounded"
    })
    const example = yield* examplePixels(image, size)
    const layout = findAreas(lineArt.layer.wall, size)
    const colors = areaColors(layout, example.data, AppConfig.colorByNumber.colorDepth)
    return { picture, layout, colors, example }
  })

export class PictureAreas extends Context.Service<
  PictureAreas,
  {
    load(pictureId: PictureId): Effect.Effect<LoadedAreas, ImageLoadFailed | UnknownPicture | CanvasContextUnavailable>
  }
>()("color-room/PictureAreas") {
  static readonly layer = Layer.effect(
    PictureAreas,
    Effect.gen(function* () {
      const catalog = yield* PictureCatalog
      const kept = new Map<string, LoadedAreas>()

      const load = (pictureId: PictureId) =>
        Effect.suspend(() => {
          const cached = kept.get(pictureId)
          if (cached) {
            return Effect.succeed(cached)
          }
          return catalog.get(pictureId).pipe(
            Effect.flatMap(analyse),
            Effect.tap((loaded) =>
              Effect.sync(() => {
                kept.set(pictureId, loaded)
                for (const key of [...kept.keys()].slice(0, Math.max(0, kept.size - KeptPictures))) {
                  kept.delete(key)
                }
              })
            )
          )
        })

      return PictureAreas.of({ load })
    })
  )
}
