import { Schema } from "effect"

export const AgeBands = ["3-4", "5-6", "7-8"] as const
export const AgeBand = Schema.Literals(AgeBands)
export type AgeBand = typeof AgeBand.Type

export const nextAgeBand = (band: AgeBand): AgeBand => AgeBands[(AgeBands.indexOf(band) + 1) % AgeBands.length] ?? "3-4"

export const ageBandLabel = (band: AgeBand): string => band.replace("-", "–")
