import { Schema } from "effect"

export const RoomIds = ["color", "paint", "draw", "make", "learn", "think", "play", "mine"] as const
export const RoomId = Schema.Literals(RoomIds)
export type RoomId = typeof RoomId.Type

export const GameIds = [
  "color-by-number",
  "mystery-picture",
  "mirror-drawing",
  "kaleidoscope",
  "dot-to-dot",
  "trace-letters",
  "scratch-art",
  "sticker-maker",
  "coloring-book",
  "cards-and-masks",
  "jigsaw",
  "memory",
  "spot-the-difference",
  "magic-brushes",
  "garden-brush",
  "spin-art",
  "marbling",
  "music-painting",
  "stained-glass",
  "bubble-print",
  "splatter",
  "stamp-prints",
  "watercolor",
  "fold-and-snip",
  "color-wheel",
  "light-and-dark",
  "warm-and-cool",
  "color-hunt",
  "color-steps",
  "color-words",
  "letter-paint",
  "opposites",
  "switch-track",
  "tint-scale",
  "sunbeam-split",
  "loom-weaver",
  "lantern-ripple",
  "color-conveyor",
  "neighbor-quilt",
  "ink-press",
  "painted-towers",
  "sneaky-shades",
  "color-market",
  "mood-stage",
  "rainbow-road",
  "paint-drops",
  "shape-mosaic",
  "copy-cat-mosaic",
  "squiggle-together",
  "story-strips",
  "treasure-map",
  "shadow-puppets",
  "beat-painter",
  "freeze-paint",
  "bead-patterns",
  "echo-bells",
  "color-sort",
  "real-colors",
  "rainbow-maker",
  "butterfly-wings",
  "listen-and-color",
  "mandala",
  "day-and-night",
  "copy-the-colors",
  "sunset-sky",
  "cake-bakery",
  "robot-workshop",
  "snowman-stack",
  "fish-pond",
  "odd-one-out",
  "color-bingo",
  "paint-pipes",
  "bubble-pop",
  "hide-and-seek",
  "line-pictures"
  "line-pictures",
  "maze",
  "finish-the-picture",
  "grid-copy",
  "draw-it"
] as const
export const GameId = Schema.Literals(GameIds)
export type GameId = typeof GameId.Type

const NonGameAppIds = ["coloring-pages", "make-your-own", "mixing-lab", "gallery", "my-coloring"] as const

export const CastleAppIds = [...NonGameAppIds, ...GameIds] as const
export type CastleAppId = (typeof CastleAppIds)[number]

export const SneakyMoodGame = Schema.Literals(["sneaky-shades", "mood-stage"])
export type SneakyMoodGame = typeof SneakyMoodGame.Type
