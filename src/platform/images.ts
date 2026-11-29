import { Effect } from "effect"
import { ImageLoadFailed } from "../domain/errors.ts"

const describe = (source: string): string =>
  source.startsWith("data:") ? source.slice(0, source.indexOf(",")) : source

export const loadImage = (source: string): Effect.Effect<HTMLImageElement, ImageLoadFailed> =>
  Effect.callback<HTMLImageElement, ImageLoadFailed>((resume) => {
    const image = new Image()
    image.onload = () => resume(Effect.succeed(image))
    image.onerror = () => resume(Effect.fail(new ImageLoadFailed({ source: describe(source) })))
    image.src = source
  })

export const canvasToBlob = (canvas: HTMLCanvasElement, type: string, quality?: number): Effect.Effect<Blob> =>
  Effect.callback<Blob>((resume) => {
    canvas.toBlob(
      (blob) => resume(blob ? Effect.succeed(blob) : Effect.die(new Error("The picture could not be exported"))),
      type,
      quality
    )
  })

export const resizeCanvas = (source: HTMLCanvasElement, size: number): HTMLCanvasElement => {
  const target = document.createElement("canvas")
  target.width = target.height = size
  target.getContext("2d")?.drawImage(source, 0, 0, size, size)
  return target
}

export const dataUrlToBlob = (dataUrl: string): Blob => {
  const [header = "", payload = ""] = dataUrl.split(",")
  const type = /data:([^;]+)/.exec(header)?.[1] ?? "application/octet-stream"
  const binary = atob(payload)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index)
  }
  return new Blob([bytes], { type })
}

export const fileNameFor = (name: string, suffix: string): string =>
  `${name
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "")}-${suffix}`

export const fileToCanvas = (file: Blob, size: number): Effect.Effect<HTMLCanvasElement, ImageLoadFailed> =>
  Effect.tryPromise({
    try: () => createImageBitmap(file),
    catch: () => new ImageLoadFailed({ source: "upload" })
  }).pipe(
    Effect.flatMap((bitmap) => {
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = size
      const context = canvas.getContext("2d", { willReadFrequently: true })
      if (!context) {
        bitmap.close()
        return Effect.fail(new ImageLoadFailed({ source: "upload" }))
      }
      context.fillStyle = "#fff"
      context.fillRect(0, 0, size, size)
      const scale = Math.min(size / bitmap.width, size / bitmap.height)
      const width = bitmap.width * scale
      const height = bitmap.height * scale
      context.drawImage(bitmap, (size - width) / 2, (size - height) / 2, width, height)
      bitmap.close()
      return Effect.succeed(canvas)
    })
  )
