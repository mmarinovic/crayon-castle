import { Effect, Schema } from "effect"
import { ColoringMode, Finish, Ink } from "./coloring.ts"
import { CategoryIds } from "../generated/catalog.ts"
import { LanguageCode } from "./language.ts"

export const ThemeFilter = Schema.Literals(["all", "mine", ...CategoryIds, "custom"])
export type ThemeFilter = typeof ThemeFilter.Type

const PreferenceFields = {
  mode: ColoringMode,
  ink: Ink,
  finish: Finish,
  brushSize: Schema.Number,
  sticker: Schema.String,
  stickerSize: Schema.Number,
  sound: Schema.Boolean,
  inspire: Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(false))),
  customColors: Schema.Array(Schema.TemplateLiteral(["#", Schema.String]))
}

export const Preferences = Schema.Struct({ ...PreferenceFields, language: LanguageCode })
export type Preferences = typeof Preferences.Type

export const StoredPreferences = Schema.Struct({ ...PreferenceFields, language: Schema.optionalKey(LanguageCode) })

export const DefaultPreferences: Preferences = {
  mode: "fill",
  ink: "#E53935",
  finish: "plain",
  brushSize: 28,
  sticker: "star",
  stickerSize: 140,
  sound: true,
  inspire: false,
  customColors: [],
  language: "en"
}
