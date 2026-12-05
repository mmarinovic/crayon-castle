import { Schema } from "effect"
import { StickerId } from "./ids.ts"

export const ColoringMode = Schema.Literals(["fill", "brush", "pen", "sticker"])
export type ColoringMode = typeof ColoringMode.Type

export const HexColor = Schema.TemplateLiteral(["#", Schema.String]).check(Schema.isPattern(/^#[0-9a-f]{6}$/i))
export type HexColor = typeof HexColor.Type

export const Ink = Schema.Union([Schema.Literal("eraser"), HexColor])
export type Ink = typeof Ink.Type

export const Finish = Schema.Literals([
  "plain",
  "rainbow",
  "glitter",
  "stripes",
  "dots",
  "hearts",
  "stars",
  "checks",
  "ombre",
  "neon"
])
export type Finish = typeof Finish.Type

export type MagicFinish = Exclude<Finish, "plain">

export const ToolSettings = Schema.Struct({
  mode: ColoringMode,
  ink: Ink,
  finish: Finish,
  brushSize: Schema.Number,
  sticker: StickerId,
  stickerSize: Schema.Number,
  penErase: Schema.Boolean
})
export type ToolSettings = typeof ToolSettings.Type

export interface Point {
  readonly x: number
  readonly y: number
}

export interface Rgb {
  readonly r: number
  readonly g: number
  readonly b: number
}

export interface Rgba extends Rgb {
  readonly a: number
}

export const BoardChange = Schema.Literals(["fill", "stroke", "sticker"])
export type BoardChange = typeof BoardChange.Type
