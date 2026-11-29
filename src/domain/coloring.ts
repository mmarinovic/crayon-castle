import { Schema } from "effect"

export const ColoringMode = Schema.Literals(["fill", "brush", "pen", "sticker"])
export type ColoringMode = typeof ColoringMode.Type

export const Ink = Schema.Union([Schema.Literal("eraser"), Schema.TemplateLiteral(["#", Schema.String])])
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
  sticker: Schema.String,
  stickerSize: Schema.Number,
  penErase: Schema.Boolean
})
export type ToolSettings = typeof ToolSettings.Type

export interface Point {
  readonly x: number
  readonly y: number
}

export interface Rgba {
  readonly r: number
  readonly g: number
  readonly b: number
  readonly a: number
}

export const BoardChange = Schema.Literals(["fill", "stroke", "sticker"])
export type BoardChange = typeof BoardChange.Type
