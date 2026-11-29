import type { Finish, Ink, Rgba } from "../domain/coloring.ts"
import { inkToRgba } from "./color.ts"
import { makeTexture } from "./textures.ts"
import type { Texture } from "./textures.ts"

export type Paint =
  | { readonly kind: "solid"; readonly color: Rgba }
  | { readonly kind: "texture"; readonly key: string; readonly texture: Texture }
  | { readonly kind: "erase" }

const cache = new Map<string, Paint>()

export function resolvePaint(ink: Ink, finish: Finish): Paint {
  if (ink === "eraser") {
    return { kind: "erase" }
  }
  if (finish === "plain") {
    return { kind: "solid", color: inkToRgba(ink) }
  }
  const key = finish === "rainbow" ? "rainbow" : `${finish}:${ink}`
  let paint = cache.get(key)
  if (!paint) {
    paint = { kind: "texture", key, texture: makeTexture(finish, inkToRgba(ink)) }
    cache.set(key, paint)
  }
  return paint
}
