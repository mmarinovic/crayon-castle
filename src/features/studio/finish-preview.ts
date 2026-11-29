import type { Ink, MagicFinish } from "../../domain/coloring.ts"
import { inkToRgba } from "../../engine/color.ts"
import { makeTexture } from "../../engine/textures.ts"

const cache = new Map<string, string>()

export const finishPreviewUrl = (finish: MagicFinish, ink: Exclude<Ink, "eraser">): string => {
  const key = `${finish}:${ink}`
  const cached = cache.get(key)
  if (cached) {
    return cached
  }
  const texture = makeTexture(finish, inkToRgba(ink))
  const canvas = document.createElement("canvas")
  canvas.width = texture.width
  canvas.height = texture.height
  canvas.getContext("2d")?.putImageData(new ImageData(texture.data, texture.width, texture.height), 0, 0)
  const url = canvas.toDataURL()
  cache.set(key, url)
  return url
}
