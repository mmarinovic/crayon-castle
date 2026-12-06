import { AppConfig } from "../config.ts"
import { SunsetDrawings, SunsetSceneIds } from "../constants/sunset-sky.ts"
import type { SunsetScene } from "../constants/sunset-sky.ts"
import { seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.sunsetSky

export interface SunsetLevel {
  readonly bands: number
}

export interface Sunset {
  readonly bands: number
  readonly scene: SunsetScene
}

export interface SkyStop {
  readonly color: string
  readonly offset: number
}

export const sunsetLevel = (level: number): SunsetLevel => levelAt(Config.levels, level)

export const sceneAt = (seed: number): SunsetScene => shuffle(SunsetSceneIds, seededRandom(seed))[0] ?? "city"

export const makeSunset = (level: number, seed: number): Sunset => ({
  bands: sunsetLevel(level).bands,
  scene: sceneAt(seed)
})

export const bandsFor = (sunset: Sunset, fills: ReadonlyArray<string | null>): ReadonlyArray<string | null> =>
  Array.from({ length: sunset.bands }, (_, index) => fills[index] ?? null)

export const paintBand = (
  sunset: Sunset,
  fills: ReadonlyArray<string | null>,
  band: number,
  color: string
): ReadonlyArray<string | null> => bandsFor(sunset, fills).map((fill, index) => (index === band ? color : fill))

export const isSkyDone = (sunset: Sunset, fills: ReadonlyArray<string | null>): boolean =>
  bandsFor(sunset, fills).every((fill) => fill !== null)

export const skyStops = (inks: ReadonlyArray<string | null>): ReadonlyArray<SkyStop> =>
  inks.flatMap((color, index) =>
    color === null ? [] : [{ color, offset: Math.round(((index + 0.5) / inks.length) * 1000) / 10 }]
  )

export const skyGradient = (stops: ReadonlyArray<SkyStop>): string | null =>
  stops.length === 0
    ? null
    : stops.length === 1
      ? (stops[0]?.color ?? null)
      : `linear-gradient(to bottom, ${stops.map((stop) => `${stop.color} ${stop.offset}%`).join(", ")})`

export const sunsetSvg = (
  sunset: Sunset,
  inks: ReadonlyArray<string | null>,
  colors: { readonly land: string; readonly lights: string; readonly sun: string },
  size: number
): string => {
  const drawing = SunsetDrawings[sunset.scene]
  const stops = skyStops(inks)
    .map((stop) => `<stop offset="${stop.offset}%" stop-color="${stop.color}"/>`)
    .join("")
  const sinks = drawing.sun.y + drawing.sun.r * 0.6
  const lights = drawing.lights === "" ? "" : `<path d="${drawing.lights}" fill="${colors.lights}"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 -50 300 300"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient></defs><rect x="0" y="-50" width="300" height="250" fill="url(#sky)"/><rect x="0" y="190" width="300" height="60" fill="${colors.land}"/><circle cx="${drawing.sun.x}" cy="${sinks}" r="${drawing.sun.r}" fill="${colors.sun}"/><path d="${drawing.land}" fill="${colors.land}"/>${lights}</svg>`
}
