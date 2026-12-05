import type { PaperId } from "../engine/magic-brushes.ts"

export const MagicPapers: Record<PaperId, { readonly base: string; readonly dots?: string; readonly fibers?: string }> =
  {
    white: { base: "#ffffff" },
    black: { base: "#1b1830" },
    kraft: { base: "#cfa874", fibers: "rgba(110, 72, 30, 0.16)" },
    dotted: { base: "#fffdf6", dots: "rgba(58, 168, 240, 0.32)" }
  }

export const MagicPaperSwatches: Record<PaperId, string> = {
  white: "#ffffff",
  black: "#1b1830",
  kraft: "#cfa874",
  dotted: "radial-gradient(circle, rgba(58,168,240,0.55) 1.6px, transparent 2px) 0 0 / 9px 9px, #fffdf6"
}

export const GlitterShine = "#ffffff"

export const GlitterGlint = "rgba(255, 255, 255, 0.95)"

export const NeonCore = "#ffffff"

export const FireworkGold = "#ffe27a"

export const RainbowStroke = { saturation: 92, lightness: 56 } as const
