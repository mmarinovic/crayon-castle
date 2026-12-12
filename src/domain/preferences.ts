import { Effect, Schema } from "effect"
import { ColoringMode, Finish, HexColor, Ink } from "./coloring.ts"
import { CategoryIds } from "../generated/catalog.ts"
import { LanguageCode } from "./language.ts"
import { StickerId } from "./ids.ts"
import { FoldedInkCount, MaxCustomColors } from "../constants/palette.ts"
import { asHexColor } from "../engine/color.ts"

export const ThemeFilter = Schema.Literals(["all", "mine", ...CategoryIds, "custom"])
export type ThemeFilter = typeof ThemeFilter.Type

const PreferenceFields = {
  mode: ColoringMode,
  ink: Ink,
  finish: Finish,
  brushSize: Schema.Number,
  sticker: StickerId,
  stickerSize: Schema.Number,
  sound: Schema.Boolean,
  inspire: Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(false))),
  voice: Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(false))),
  bar: Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(true))),
  tray: Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(true))),
  customColors: Schema.Array(HexColor),
  recentInks: Schema.Array(Ink).pipe(Schema.withDecodingDefaultKey(Effect.succeed([])))
}

export const Preferences = Schema.Struct({ ...PreferenceFields, language: LanguageCode })
export type Preferences = typeof Preferences.Type

export const StoredPreferences = Schema.Struct({ ...PreferenceFields, language: Schema.optionalKey(LanguageCode) })

export const DefaultPreferences: Preferences = {
  mode: "fill",
  ink: "#E53935",
  finish: "plain",
  brushSize: 28,
  sticker: StickerId.make("star"),
  stickerSize: 140,
  sound: true,
  inspire: false,
  voice: false,
  bar: true,
  tray: true,
  customColors: [],
  recentInks: [],
  language: "en"
}

export const withCustomColor = (
  preferences: Preferences,
  color: string
): Pick<Preferences, "ink" | "customColors"> | null => {
  const ink = asHexColor(color)
  if (ink === null) {
    return null
  }
  const customColors = [ink, ...preferences.customColors.filter((existing) => existing !== ink)].slice(
    0,
    MaxCustomColors
  )
  return { ink, customColors }
}

export const withRecentInk = (recent: ReadonlyArray<Ink>, ink: Ink): ReadonlyArray<Ink> =>
  ink === "eraser" ? recent : [ink, ...recent.filter((existing) => existing !== ink)].slice(0, FoldedInkCount)
