import type { CastleAppId, RoomId } from "../domain/castle.ts"
import { RoomIds } from "../domain/castle.ts"
import type { IconName } from "../components/icon.ts"
import { AppRoute } from "../routes.ts"

export interface Room {
  readonly id: RoomId
  readonly icon: IconName
}

export interface CastleApp {
  readonly id: CastleAppId
  readonly room: RoomId
  readonly icon: IconName
  readonly route: AppRoute
}

const RoomIcons: Record<RoomId, IconName> = {
  color: "palette",
  paint: "brush",
  draw: "pen",
  make: "scissors",
  learn: "bulb",
  think: "brain",
  play: "gamepad",
  mine: "heart"
}

export const Rooms: ReadonlyArray<Room> = RoomIds.map((id) => ({ id, icon: RoomIcons[id] }))

export const CastleApps: ReadonlyArray<CastleApp> = [
  { id: "coloring-pages", room: "color", icon: "fill", route: AppRoute.Coloring() },
  {
    id: "color-by-number",
    room: "color",
    icon: "number",
    route: AppRoute.Game({ params: { game: "color-by-number" } })
  },
  {
    id: "mystery-picture",
    room: "color",
    icon: "question",
    route: AppRoute.Game({ params: { game: "mystery-picture" } })
  },
  { id: "magic-brushes", room: "paint", icon: "sparkle", route: AppRoute.Game({ params: { game: "magic-brushes" } }) },
  { id: "garden-brush", room: "paint", icon: "flower", route: AppRoute.Game({ params: { game: "garden-brush" } }) },
  { id: "spin-art", room: "paint", icon: "spin", route: AppRoute.Game({ params: { game: "spin-art" } }) },
  { id: "marbling", room: "paint", icon: "drop", route: AppRoute.Game({ params: { game: "marbling" } }) },
  { id: "music-painting", room: "paint", icon: "music", route: AppRoute.Game({ params: { game: "music-painting" } }) },
  { id: "stained-glass", room: "paint", icon: "window", route: AppRoute.Game({ params: { game: "stained-glass" } }) },
  { id: "bubble-print", room: "paint", icon: "bubbles", route: AppRoute.Game({ params: { game: "bubble-print" } }) },
  { id: "splatter", room: "paint", icon: "splat", route: AppRoute.Game({ params: { game: "splatter" } }) },
  { id: "stamp-prints", room: "paint", icon: "stamp", route: AppRoute.Game({ params: { game: "stamp-prints" } }) },
  { id: "watercolor", room: "paint", icon: "watercolor", route: AppRoute.Game({ params: { game: "watercolor" } }) },
  { id: "mirror-drawing", room: "draw", icon: "mirror", route: AppRoute.Game({ params: { game: "mirror-drawing" } }) },
  {
    id: "kaleidoscope",
    room: "draw",
    icon: "kaleidoscope",
    route: AppRoute.Game({ params: { game: "kaleidoscope" } })
  },
  { id: "dot-to-dot", room: "draw", icon: "dots", route: AppRoute.Game({ params: { game: "dot-to-dot" } }) },
  { id: "trace-letters", room: "draw", icon: "letter", route: AppRoute.Game({ params: { game: "trace-letters" } }) },
  { id: "scratch-art", room: "draw", icon: "scratch", route: AppRoute.Game({ params: { game: "scratch-art" } }) },
  { id: "line-pictures", room: "draw", icon: "waves", route: AppRoute.Game({ params: { game: "line-pictures" } }) },
  { id: "maze", room: "draw", icon: "maze", route: AppRoute.Game({ params: { game: "maze" } }) },
  {
    id: "finish-the-picture",
    room: "draw",
    icon: "halfHeart",
    route: AppRoute.Game({ params: { game: "finish-the-picture" } })
  },
  { id: "grid-copy", room: "draw", icon: "gridPencil", route: AppRoute.Game({ params: { game: "grid-copy" } }) },
  { id: "draw-it", room: "draw", icon: "easel", route: AppRoute.Game({ params: { game: "draw-it" } }) },
  { id: "make-your-own", room: "make", icon: "plus", route: AppRoute.Pack({ params: { pack: "custom" } }) },
  { id: "sticker-maker", room: "make", icon: "sticker", route: AppRoute.Game({ params: { game: "sticker-maker" } }) },
  { id: "coloring-book", room: "make", icon: "book", route: AppRoute.Game({ params: { game: "coloring-book" } }) },
  { id: "cards-and-masks", room: "make", icon: "mask", route: AppRoute.Game({ params: { game: "cards-and-masks" } }) },
  { id: "fold-and-snip", room: "make", icon: "scissors", route: AppRoute.Game({ params: { game: "fold-and-snip" } }) },
  { id: "cake-bakery", room: "make", icon: "cake", route: AppRoute.Game({ params: { game: "cake-bakery" } }) },
  { id: "robot-workshop", room: "make", icon: "robot", route: AppRoute.Game({ params: { game: "robot-workshop" } }) },
  { id: "snowman-stack", room: "make", icon: "snowman", route: AppRoute.Game({ params: { game: "snowman-stack" } }) },
  { id: "kite-maker", room: "make", icon: "kite", route: AppRoute.Game({ params: { game: "kite-maker" } }) },
  { id: "pizza-maker", room: "make", icon: "pizza", route: AppRoute.Game({ params: { game: "pizza-maker" } }) },
  { id: "puppet-maker", room: "make", icon: "puppet", route: AppRoute.Game({ params: { game: "puppet-maker" } }) },
  { id: "flowerbed", room: "make", icon: "planter", route: AppRoute.Game({ params: { game: "flowerbed" } }) },
  { id: "mixing-lab", room: "learn", icon: "pot", route: AppRoute.MixingLab() },
  { id: "color-wheel", room: "learn", icon: "wheel", route: AppRoute.Game({ params: { game: "color-wheel" } }) },
  {
    id: "light-and-dark",
    room: "learn",
    icon: "contrast",
    route: AppRoute.Game({ params: { game: "light-and-dark" } })
  },
  {
    id: "warm-and-cool",
    room: "learn",
    icon: "thermometer",
    route: AppRoute.Game({ params: { game: "warm-and-cool" } })
  },
  { id: "color-hunt", room: "learn", icon: "search", route: AppRoute.Game({ params: { game: "color-hunt" } }) },
  { id: "color-steps", room: "learn", icon: "steps", route: AppRoute.Game({ params: { game: "color-steps" } }) },
  { id: "color-words", room: "learn", icon: "translate", route: AppRoute.Game({ params: { game: "color-words" } }) },
  { id: "letter-paint", room: "learn", icon: "letter", route: AppRoute.Game({ params: { game: "letter-paint" } }) },
  { id: "opposites", room: "learn", icon: "flipShape", route: AppRoute.Game({ params: { game: "opposites" } }) },
  { id: "switch-track", room: "think", icon: "shuffle", route: AppRoute.Game({ params: { game: "switch-track" } }) },
  { id: "tint-scale", room: "think", icon: "scale", route: AppRoute.Game({ params: { game: "tint-scale" } }) },
  { id: "sunbeam-split", room: "think", icon: "prism", route: AppRoute.Game({ params: { game: "sunbeam-split" } }) },
  { id: "loom-weaver", room: "think", icon: "loom", route: AppRoute.Game({ params: { game: "loom-weaver" } }) },
  { id: "lantern-ripple", room: "think", icon: "bulb", route: AppRoute.Game({ params: { game: "lantern-ripple" } }) },
  { id: "color-conveyor", room: "think", icon: "gear", route: AppRoute.Game({ params: { game: "color-conveyor" } }) },
  { id: "neighbor-quilt", room: "think", icon: "quilt", route: AppRoute.Game({ params: { game: "neighbor-quilt" } }) },
  { id: "ink-press", room: "think", icon: "layers", route: AppRoute.Game({ params: { game: "ink-press" } }) },
  { id: "painted-towers", room: "think", icon: "tower", route: AppRoute.Game({ params: { game: "painted-towers" } }) },
  { id: "sneaky-shades", room: "think", icon: "eye", route: AppRoute.Game({ params: { game: "sneaky-shades" } }) },
  { id: "color-market", room: "think", icon: "basket", route: AppRoute.Game({ params: { game: "color-market" } }) },
  { id: "mood-stage", room: "think", icon: "mask", route: AppRoute.Game({ params: { game: "mood-stage" } }) },
  { id: "rainbow-road", room: "play", icon: "dice", route: AppRoute.Game({ params: { game: "rainbow-road" } }) },
  { id: "paint-drops", room: "learn", icon: "dotsMany", route: AppRoute.Game({ params: { game: "paint-drops" } }) },
  { id: "shape-mosaic", room: "think", icon: "shapes", route: AppRoute.Game({ params: { game: "shape-mosaic" } }) },
  { id: "copy-cat-mosaic", room: "draw", icon: "grid", route: AppRoute.Game({ params: { game: "copy-cat-mosaic" } }) },
  {
    id: "squiggle-together",
    room: "draw",
    icon: "pen",
    route: AppRoute.Game({ params: { game: "squiggle-together" } })
  },
  { id: "story-strips", room: "learn", icon: "book", route: AppRoute.Game({ params: { game: "story-strips" } }) },
  { id: "treasure-map", room: "think", icon: "map", route: AppRoute.Game({ params: { game: "treasure-map" } }) },
  { id: "shadow-puppets", room: "learn", icon: "sunny", route: AppRoute.Game({ params: { game: "shadow-puppets" } }) },
  { id: "beat-painter", room: "paint", icon: "beat", route: AppRoute.Game({ params: { game: "beat-painter" } }) },
  { id: "freeze-paint", room: "paint", icon: "stop", route: AppRoute.Game({ params: { game: "freeze-paint" } }) },
  { id: "color-sort", room: "color", icon: "sort", route: AppRoute.Game({ params: { game: "color-sort" } }) },
  { id: "real-colors", room: "color", icon: "apple", route: AppRoute.Game({ params: { game: "real-colors" } }) },
  { id: "rainbow-maker", room: "color", icon: "rainbow", route: AppRoute.Game({ params: { game: "rainbow-maker" } }) },
  {
    id: "butterfly-wings",
    room: "color",
    icon: "butterfly",
    route: AppRoute.Game({ params: { game: "butterfly-wings" } })
  },
  {
    id: "listen-and-color",
    room: "color",
    icon: "ear",
    route: AppRoute.Game({ params: { game: "listen-and-color" } })
  },
  { id: "mandala", room: "color", icon: "mandala", route: AppRoute.Game({ params: { game: "mandala" } }) },
  { id: "day-and-night", room: "color", icon: "dayNight", route: AppRoute.Game({ params: { game: "day-and-night" } }) },
  {
    id: "copy-the-colors",
    room: "color",
    icon: "copyColors",
    route: AppRoute.Game({ params: { game: "copy-the-colors" } })
  },
  { id: "sunset-sky", room: "color", icon: "sunset", route: AppRoute.Game({ params: { game: "sunset-sky" } }) },
  { id: "jigsaw", room: "play", icon: "puzzle", route: AppRoute.Game({ params: { game: "jigsaw" } }) },
  { id: "memory", room: "play", icon: "cards", route: AppRoute.Game({ params: { game: "memory" } }) },
  {
    id: "spot-the-difference",
    room: "play",
    icon: "search",
    route: AppRoute.Game({ params: { game: "spot-the-difference" } })
  },
  { id: "bead-patterns", room: "play", icon: "beads", route: AppRoute.Game({ params: { game: "bead-patterns" } }) },
  { id: "echo-bells", room: "play", icon: "bell", route: AppRoute.Game({ params: { game: "echo-bells" } }) },
  { id: "fish-pond", room: "play", icon: "fish", route: AppRoute.Game({ params: { game: "fish-pond" } }) },
  { id: "odd-one-out", room: "play", icon: "oddOne", route: AppRoute.Game({ params: { game: "odd-one-out" } }) },
  { id: "color-bingo", room: "play", icon: "bingo", route: AppRoute.Game({ params: { game: "color-bingo" } }) },
  { id: "paint-pipes", room: "play", icon: "pipe", route: AppRoute.Game({ params: { game: "paint-pipes" } }) },
  { id: "bubble-pop", room: "play", icon: "bubblePop", route: AppRoute.Game({ params: { game: "bubble-pop" } }) },
  { id: "hide-and-seek", room: "play", icon: "peek", route: AppRoute.Game({ params: { game: "hide-and-seek" } }) },
  { id: "gallery", room: "mine", icon: "gallery", route: AppRoute.Gallery() },
  { id: "my-coloring", room: "mine", icon: "brush", route: AppRoute.Pack({ params: { pack: "mine" } }) }
]

export const appsIn = (room: RoomId): ReadonlyArray<CastleApp> => CastleApps.filter((app) => app.room === room)

const SeasonApps = new Map<string, ReadonlyArray<CastleAppId>>([
  ["christmas", ["snowman-stack", "jigsaw", "memory", "spot-the-difference"]]
])

export const seasonAppsFor = (pack: string): ReadonlyArray<CastleApp> =>
  (SeasonApps.get(pack) ?? []).flatMap((id) => CastleApps.filter((app) => app.id === id))
