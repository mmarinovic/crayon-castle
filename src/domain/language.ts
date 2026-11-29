import { Schema } from "effect"
import { LanguageCodes } from "../generated/locales.ts"

export const LanguageCode = Schema.Literals(LanguageCodes)
export type LanguageCode = typeof LanguageCode.Type
