import type { PatchTone } from "../engine/freeze-paint.ts"
import type { HexColor } from "../domain/coloring.ts"

export const FreezePaper = { top: "#ffffff", bottom: "#f4f8ff" } as const

export const FreezePatches: Readonly<Record<PatchTone, { readonly fill: HexColor; readonly edge: HexColor }>> = {
  blue: { fill: "#bfe3ff", edge: "#6cb8f2" },
  sun: { fill: "#fff0b3", edge: "#f3cf5c" },
  pink: { fill: "#ffd9e6", edge: "#f59ab9" }
}

export const FreezeFrost = {
  veil: "rgba(214, 236, 255, 0.38)",
  flake: "#5fb4ee",
  edge: "rgba(95, 180, 238, 0.85)",
  dim: "rgba(255, 255, 255, 0.55)"
} as const

export const FreezeSparkles = ["#ffc83d", "#ff5c8a", "#3cc8a0", "#3aa8f0", "#8e5ce6"] as const

export const FreezeGlow = "rgba(58, 168, 240, 0.95)"

export const FreezeMelody = [72, 74, 76, 79, 76, 74, 72, 67, 69, 72, 74, 76, 74, 72, 69, 67] as const

export const FreezeBass = [48, 48, 45, 45, 41, 41, 43, 43] as const

export const FreezeSparkleNotes = [84, 88, 91, 96] as const
