import { AppConfig } from "../config.ts"
import type { Picture } from "../domain/picture.ts"
import type { PictureId } from "../domain/ids.ts"

export const dayKey = (today: Date): string =>
  [today.getFullYear(), today.getMonth() + 1, today.getDate()].map((part) => String(part).padStart(2, "0")).join("-")

const hash = (text: string): number => {
  let value = 2_166_136_261
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 16_777_619)
  }
  return value >>> 0
}

export const pickPictureOfTheDay = (
  pictures: ReadonlyArray<Picture>,
  day: string,
  isColored: (pictureId: PictureId) => boolean,
  seasonalThemes: ReadonlyArray<string> = []
): Picture | undefined => {
  const skipped: ReadonlyArray<string> = AppConfig.pictureOfTheDay.skipPacks
  const fresh = pictures.filter((picture) => !skipped.includes(picture.theme) && !isColored(picture.id))
  const seasonal = fresh.filter((picture) => seasonalThemes.includes(picture.theme))
  const pool = seasonal.length > 0 ? seasonal : fresh
  let best: Picture | undefined
  let bestScore = Infinity
  for (const picture of pool) {
    const score = hash(`${day}:${picture.id}`)
    if (score < bestScore) {
      bestScore = score
      best = picture
    }
  }
  return best
}
