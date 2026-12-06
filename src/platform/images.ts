import { Effect } from "effect"
import { CanvasContextUnavailable, CanvasExportFailed, ImageLoadFailed } from "../domain/errors.ts"

const describe = (source: string): string =>
  source.startsWith("data:") ? source.slice(0, source.indexOf(",")) : source

export const loadImage = (source: string): Effect.Effect<HTMLImageElement, ImageLoadFailed> =>
  Effect.callback<HTMLImageElement, ImageLoadFailed>((resume) => {
    const image = new Image()
    image.onload = () => resume(Effect.succeed(image))
    image.onerror = () => resume(Effect.fail(new ImageLoadFailed({ source: describe(source) })))
    image.src = source
    return Effect.sync(() => {
      image.onload = null
      image.onerror = null
      image.removeAttribute("src")
    })
  })

export const canvasToBlob = (
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number
): Effect.Effect<Blob, CanvasExportFailed> =>
  Effect.try({
    try: () =>
      Effect.callback<Blob, CanvasExportFailed>((resume) => {
        canvas.toBlob(
          (blob) => resume(blob ? Effect.succeed(blob) : Effect.fail(new CanvasExportFailed())),
          type,
          quality
        )
      }),
    catch: () => new CanvasExportFailed()
  }).pipe(Effect.flatten)

export const resizeCanvas = (source: HTMLCanvasElement, size: number): HTMLCanvasElement => {
  const target = document.createElement("canvas")
  target.width = target.height = size
  target.getContext("2d")?.drawImage(source, 0, 0, size, size)
  return target
}

export const squareCanvas = (source: HTMLCanvasElement, mat: string): HTMLCanvasElement => {
  if (source.width === source.height) {
    return source
  }
  const side = Math.max(source.width, source.height)
  const target = document.createElement("canvas")
  target.width = target.height = side
  const ctx = target.getContext("2d")
  if (ctx) {
    ctx.fillStyle = mat
    ctx.fillRect(0, 0, side, side)
    ctx.drawImage(source, Math.round((side - source.width) / 2), Math.round((side - source.height) / 2))
  }
  return target
}

export const dataUrlToBlob = (dataUrl: string): Effect.Effect<Blob, ImageLoadFailed> =>
  Effect.try({
    try: () => {
      const [header = "", payload = ""] = dataUrl.split(",")
      const type = /data:([^;]+)/.exec(header)?.[1] ?? "application/octet-stream"
      const binary = atob(payload)
      const bytes = new Uint8Array(binary.length)
      for (let index = 0; index < binary.length; index++) {
        bytes[index] = binary.charCodeAt(index)
      }
      return new Blob([bytes], { type })
    },
    catch: () => new ImageLoadFailed({ source: describe(dataUrl) })
  })

export const fileNameFor = (name: string, suffix: string): string =>
  `${name
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "")}-${suffix}`

const drawFitted = (bitmap: ImageBitmap, size: number): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable> =>
  Effect.suspend(() => {
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = size
    const context = canvas.getContext("2d", { willReadFrequently: true })
    if (!context) {
      return Effect.fail(new CanvasContextUnavailable())
    }
    context.fillStyle = "#fff"
    context.fillRect(0, 0, size, size)
    const scale = Math.min(size / bitmap.width, size / bitmap.height)
    const width = bitmap.width * scale
    const height = bitmap.height * scale
    context.drawImage(bitmap, (size - width) / 2, (size - height) / 2, width, height)
    return Effect.succeed(canvas)
  })

export const fileToCanvas = (
  file: Blob,
  size: number
): Effect.Effect<HTMLCanvasElement, ImageLoadFailed | CanvasContextUnavailable> =>
  Effect.acquireUseRelease(
    Effect.tryPromise({
      try: () => createImageBitmap(file),
      catch: () => new ImageLoadFailed({ source: "upload" })
    }),
    (bitmap) => drawFitted(bitmap, size),
    (bitmap) => Effect.sync(() => bitmap.close())
  )

export const svgCanvas = (svg: string, size: number): Effect.Effect<HTMLCanvasElement, ImageLoadFailed> =>
  loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`).pipe(
    Effect.map((image) => {
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = size
      canvas.getContext("2d")?.drawImage(image, 0, 0, size, size)
      return canvas
    })
  )
