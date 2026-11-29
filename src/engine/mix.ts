export type PigmentId = "red" | "yellow" | "blue" | "white" | "black"

export interface Drops {
  readonly red: number
  readonly yellow: number
  readonly blue: number
  readonly white: number
  readonly black: number
}

export interface PaintCornerColors {
  readonly white: string
  readonly red: string
  readonly yellow: string
  readonly blue: string
  readonly orange: string
  readonly purple: string
  readonly green: string
  readonly brown: string
  readonly black: string
}

type Rgb = readonly [number, number, number]

export const NoDrops: Drops = { red: 0, yellow: 0, blue: 0, white: 0, black: 0 }

const toRgb = (hex: string): Rgb => [
  Number.parseInt(hex.slice(1, 3), 16) / 255,
  Number.parseInt(hex.slice(3, 5), 16) / 255,
  Number.parseInt(hex.slice(5, 7), 16) / 255
]

const toHex = (color: Rgb): string =>
  `#${color
    .map((channel) =>
      Math.round(Math.min(1, Math.max(0, channel)) * 255)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`

const lerp = (from: Rgb, to: Rgb, amount: number): Rgb => [
  from[0] + (to[0] - from[0]) * amount,
  from[1] + (to[1] - from[1]) * amount,
  from[2] + (to[2] - from[2]) * amount
]

const rybToRgb = (red: number, yellow: number, blue: number, corners: PaintCornerColors): Rgb => {
  const c = {
    white: toRgb(corners.white),
    red: toRgb(corners.red),
    yellow: toRgb(corners.yellow),
    blue: toRgb(corners.blue),
    orange: toRgb(corners.orange),
    purple: toRgb(corners.purple),
    green: toRgb(corners.green),
    brown: toRgb(corners.brown)
  }
  const noBlue = lerp(lerp(c.white, c.red, red), lerp(c.yellow, c.orange, red), yellow)
  const withBlue = lerp(lerp(c.blue, c.purple, red), lerp(c.green, c.brown, red), yellow)
  return lerp(noBlue, withBlue, blue)
}

export const dropCount = (drops: Drops): number => drops.red + drops.yellow + drops.blue + drops.white + drops.black

export const addDrop = (drops: Drops, pigment: PigmentId, limit: number): Drops =>
  dropCount(drops) >= limit ? drops : { ...drops, [pigment]: drops[pigment] + 1 }

export const mixPaint = (drops: Drops, corners: PaintCornerColors): string | null => {
  const total = dropCount(drops)
  if (total === 0) {
    return null
  }
  const white = toRgb(corners.white)
  const black = toRgb(corners.black)
  const colored = drops.red + drops.yellow + drops.blue
  if (colored === 0) {
    return toHex(lerp(white, black, drops.black / total))
  }
  const strongest = Math.max(drops.red, drops.yellow, drops.blue)
  const hue = rybToRgb(drops.red / strongest, drops.yellow / strongest, drops.blue / strongest, corners)
  const lightened = lerp(hue, white, drops.white / total)
  return toHex(lerp(lightened, black, drops.black / total))
}
