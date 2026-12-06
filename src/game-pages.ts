import { Component } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import type { GameId } from "./domain/castle.ts"
import type { Preferences } from "./domain/preferences.ts"
import { GameLoading } from "./components/game-loading.ts"
import { textFor } from "./i18n/text.ts"

const ColorByNumberPage = Component.lazy("ColorByNumberPage", () =>
  import("./features/color-by-number/color-by-number-page.ts").then((module) => module.ColorByNumberPage)
)
const MysteryPicturePage = Component.lazy("MysteryPicturePage", () =>
  import("./features/mystery-picture/mystery-picture-page.ts").then((module) => module.MysteryPicturePage)
)
const MirrorDrawingPage = Component.lazy("MirrorDrawingPage", () =>
  import("./features/mirror-drawing/mirror-drawing-page.ts").then((module) => module.MirrorDrawingPage)
)
const KaleidoscopePage = Component.lazy("KaleidoscopePage", () =>
  import("./features/kaleidoscope/kaleidoscope-page.ts").then((module) => module.KaleidoscopePage)
)
const DotToDotPage = Component.lazy("DotToDotPage", () =>
  import("./features/dot-to-dot/dot-to-dot-page.ts").then((module) => module.DotToDotPage)
)
const TraceLettersPage = Component.lazy("TraceLettersPage", () =>
  import("./features/trace-letters/trace-letters-page.ts").then((module) => module.TraceLettersPage)
)
const ScratchArtPage = Component.lazy("ScratchArtPage", () =>
  import("./features/scratch-art/scratch-art-page.ts").then((module) => module.ScratchArtPage)
)
const StickerMakerPage = Component.lazy("StickerMakerPage", () =>
  import("./features/sticker-maker/sticker-maker-page.ts").then((module) => module.StickerMakerPage)
)
const ColoringBookPage = Component.lazy("ColoringBookPage", () =>
  import("./features/coloring-book/coloring-book-page.ts").then((module) => module.ColoringBookPage)
)
const CardsAndMasksPage = Component.lazy("CardsAndMasksPage", () =>
  import("./features/cards-and-masks/cards-and-masks-page.ts").then((module) => module.CardsAndMasksPage)
)
const JigsawPage = Component.lazy("JigsawPage", () =>
  import("./features/jigsaw/jigsaw-page.ts").then((module) => module.JigsawPage)
)
const MemoryPage = Component.lazy("MemoryPage", () =>
  import("./features/memory/memory-page.ts").then((module) => module.MemoryPage)
)
const SpotTheDifferencePage = Component.lazy("SpotTheDifferencePage", () =>
  import("./features/spot-the-difference/spot-the-difference-page.ts").then((module) => module.SpotTheDifferencePage)
)
const MagicBrushesPage = Component.lazy("MagicBrushesPage", () =>
  import("./features/magic-brushes/magic-brushes-page.ts").then((module) => module.MagicBrushesPage)
)
const GardenBrushPage = Component.lazy("GardenBrushPage", () =>
  import("./features/garden-brush/garden-brush-page.ts").then((module) => module.GardenBrushPage)
)
const SpinArtPage = Component.lazy("SpinArtPage", () =>
  import("./features/spin-art/spin-art-page.ts").then((module) => module.SpinArtPage)
)
const MarblingPage = Component.lazy("MarblingPage", () =>
  import("./features/marbling/marbling-page.ts").then((module) => module.MarblingPage)
)
const MusicPaintingPage = Component.lazy("MusicPaintingPage", () =>
  import("./features/music-painting/music-painting-page.ts").then((module) => module.MusicPaintingPage)
)
const StainedGlassPage = Component.lazy("StainedGlassPage", () =>
  import("./features/stained-glass/stained-glass-page.ts").then((module) => module.StainedGlassPage)
)
const BubblePrintPage = Component.lazy("BubblePrintPage", () =>
  import("./features/bubble-print/bubble-print-page.ts").then((module) => module.BubblePrintPage)
)
const SplatterPage = Component.lazy("SplatterPage", () =>
  import("./features/splatter/splatter-page.ts").then((module) => module.SplatterPage)
)
const StampPrintsPage = Component.lazy("StampPrintsPage", () =>
  import("./features/stamp-prints/stamp-prints-page.ts").then((module) => module.StampPrintsPage)
)
const WatercolorPage = Component.lazy("WatercolorPage", () =>
  import("./features/watercolor/watercolor-page.ts").then((module) => module.WatercolorPage)
)
const FoldAndSnipPage = Component.lazy("FoldAndSnipPage", () =>
  import("./features/fold-and-snip/fold-and-snip-page.ts").then((module) => module.FoldAndSnipPage)
)
const ColorWheelPage = Component.lazy("ColorWheelPage", () =>
  import("./features/color-wheel/color-wheel-page.ts").then((module) => module.ColorWheelPage)
)
const LightAndDarkPage = Component.lazy("LightAndDarkPage", () =>
  import("./features/light-and-dark/light-and-dark-page.ts").then((module) => module.LightAndDarkPage)
)
const WarmAndCoolPage = Component.lazy("WarmAndCoolPage", () =>
  import("./features/warm-and-cool/warm-and-cool-page.ts").then((module) => module.WarmAndCoolPage)
)
const ColorHuntPage = Component.lazy("ColorHuntPage", () =>
  import("./features/color-hunt/color-hunt-page.ts").then((module) => module.ColorHuntPage)
)
const ColorStepsPage = Component.lazy("ColorStepsPage", () =>
  import("./features/color-steps/color-steps-page.ts").then((module) => module.ColorStepsPage)
)
const ColorWordsPage = Component.lazy("ColorWordsPage", () =>
  import("./features/color-words/color-words-page.ts").then((module) => module.ColorWordsPage)
)
const LetterPaintPage = Component.lazy("LetterPaintPage", () =>
  import("./features/letter-paint/letter-paint-page.ts").then((module) => module.LetterPaintPage)
)
const OppositesPage = Component.lazy("OppositesPage", () =>
  import("./features/opposites/opposites-page.ts").then((module) => module.OppositesPage)
)
const SwitchTrackPage = Component.lazy("SwitchTrackPage", () =>
  import("./features/switch-track/switch-track-page.ts").then((module) => module.SwitchTrackPage)
)
const TintScalePage = Component.lazy("TintScalePage", () =>
  import("./features/tint-scale/tint-scale-page.ts").then((module) => module.TintScalePage)
)
const SunbeamSplitPage = Component.lazy("SunbeamSplitPage", () =>
  import("./features/sunbeam-split/sunbeam-split-page.ts").then((module) => module.SunbeamSplitPage)
)
const LoomWeaverPage = Component.lazy("LoomWeaverPage", () =>
  import("./features/loom-weaver/loom-weaver-page.ts").then((module) => module.LoomWeaverPage)
)
const LanternRipplePage = Component.lazy("LanternRipplePage", () =>
  import("./features/lantern-ripple/lantern-ripple-page.ts").then((module) => module.LanternRipplePage)
)
const ColorConveyorPage = Component.lazy("ColorConveyorPage", () =>
  import("./features/color-conveyor/color-conveyor-page.ts").then((module) => module.ColorConveyorPage)
)
const NeighborQuiltPage = Component.lazy("NeighborQuiltPage", () =>
  import("./features/neighbor-quilt/neighbor-quilt-page.ts").then((module) => module.NeighborQuiltPage)
)
const InkPressPage = Component.lazy("InkPressPage", () =>
  import("./features/ink-press/ink-press-page.ts").then((module) => module.InkPressPage)
)
const PaintedTowersPage = Component.lazy("PaintedTowersPage", () =>
  import("./features/painted-towers/painted-towers-page.ts").then((module) => module.PaintedTowersPage)
)
const SneakyShadesPage = Component.lazy("SneakyShadesPage", () =>
  import("./features/sneaky-shades/sneaky-shades-page.ts").then((module) => module.SneakyShadesPage)
)
const ColorMarketPage = Component.lazy("ColorMarketPage", () =>
  import("./features/color-market/color-market-page.ts").then((module) => module.ColorMarketPage)
)
const MoodStagePage = Component.lazy("MoodStagePage", () =>
  import("./features/mood-stage/mood-stage-page.ts").then((module) => module.MoodStagePage)
)
const RainbowRoadPage = Component.lazy("RainbowRoadPage", () =>
  import("./features/rainbow-road/rainbow-road-page.ts").then((module) => module.RainbowRoadPage)
)
const PaintDropsPage = Component.lazy("PaintDropsPage", () =>
  import("./features/paint-drops/paint-drops-page.ts").then((module) => module.PaintDropsPage)
)
const ShapeMosaicPage = Component.lazy("ShapeMosaicPage", () =>
  import("./features/shape-mosaic/shape-mosaic-page.ts").then((module) => module.ShapeMosaicPage)
)
const CopyCatMosaicPage = Component.lazy("CopyCatMosaicPage", () =>
  import("./features/copy-cat-mosaic/copy-cat-mosaic-page.ts").then((module) => module.CopyCatMosaicPage)
)
const SquiggleTogetherPage = Component.lazy("SquiggleTogetherPage", () =>
  import("./features/squiggle-together/squiggle-together-page.ts").then((module) => module.SquiggleTogetherPage)
)
const StoryStripsPage = Component.lazy("StoryStripsPage", () =>
  import("./features/story-strips/story-strips-page.ts").then((module) => module.StoryStripsPage)
)
const TreasureMapPage = Component.lazy("TreasureMapPage", () =>
  import("./features/treasure-map/treasure-map-page.ts").then((module) => module.TreasureMapPage)
)
const ShadowPuppetsPage = Component.lazy("ShadowPuppetsPage", () =>
  import("./features/shadow-puppets/shadow-puppets-page.ts").then((module) => module.ShadowPuppetsPage)
)
const BeatPainterPage = Component.lazy("BeatPainterPage", () =>
  import("./features/beat-painter/beat-painter-page.ts").then((module) => module.BeatPainterPage)
)
const FreezePaintPage = Component.lazy("FreezePaintPage", () =>
  import("./features/freeze-paint/freeze-paint-page.ts").then((module) => module.FreezePaintPage)
)
const BeadPatternsPage = Component.lazy("BeadPatternsPage", () =>
  import("./features/bead-patterns/bead-patterns-page.ts").then((module) => module.BeadPatternsPage)
)
const EchoBellsPage = Component.lazy("EchoBellsPage", () =>
  import("./features/echo-bells/echo-bells-page.ts").then((module) => module.EchoBellsPage)
)
const ColorSortPage = Component.lazy("ColorSortPage", () =>
  import("./features/color-sort/color-sort-page.ts").then((module) => module.ColorSortPage)
)

const RealColorsPage = Component.lazy("RealColorsPage", () =>
  import("./features/real-colors/real-colors-page.ts").then((module) => module.RealColorsPage)
)
const RainbowMakerPage = Component.lazy("RainbowMakerPage", () =>
  import("./features/rainbow-maker/rainbow-maker-page.ts").then((module) => module.RainbowMakerPage)
)
const ButterflyWingsPage = Component.lazy("ButterflyWingsPage", () =>
  import("./features/butterfly-wings/butterfly-wings-page.ts").then((module) => module.ButterflyWingsPage)
)
const ListenAndColorPage = Component.lazy("ListenAndColorPage", () =>
  import("./features/listen-and-color/listen-and-color-page.ts").then((module) => module.ListenAndColorPage)
)
const MandalaPage = Component.lazy("MandalaPage", () =>
  import("./features/mandala/mandala-page.ts").then((module) => module.MandalaPage)
)
const DayAndNightPage = Component.lazy("DayAndNightPage", () =>
  import("./features/day-and-night/day-and-night-page.ts").then((module) => module.DayAndNightPage)
)
const CopyTheColorsPage = Component.lazy("CopyTheColorsPage", () =>
  import("./features/copy-the-colors/copy-the-colors-page.ts").then((module) => module.CopyTheColorsPage)
)
const SunsetSkyPage = Component.lazy("SunsetSkyPage", () =>
  import("./features/sunset-sky/sunset-sky-page.ts").then((module) => module.SunsetSkyPage)
)
const CakeBakeryPage = Component.lazy("CakeBakeryPage", () =>
  import("./features/cake-bakery/cake-bakery-page.ts").then((module) => module.CakeBakeryPage)
)
const RobotWorkshopPage = Component.lazy("RobotWorkshopPage", () =>
  import("./features/robot-workshop/robot-workshop-page.ts").then((module) => module.RobotWorkshopPage)
)
const SnowmanStackPage = Component.lazy("SnowmanStackPage", () =>
  import("./features/snowman-stack/snowman-stack-page.ts").then((module) => module.SnowmanStackPage)
)
const KiteMakerPage = Component.lazy("KiteMakerPage", () =>
  import("./features/kite-maker/kite-maker-page.ts").then((module) => module.KiteMakerPage)
)
const PizzaMakerPage = Component.lazy("PizzaMakerPage", () =>
  import("./features/pizza-maker/pizza-maker-page.ts").then((module) => module.PizzaMakerPage)
)
const PuppetMakerPage = Component.lazy("PuppetMakerPage", () =>
  import("./features/puppet-maker/puppet-maker-page.ts").then((module) => module.PuppetMakerPage)
)
const FlowerbedPage = Component.lazy("FlowerbedPage", () =>
  import("./features/flowerbed/flowerbed-page.ts").then((module) => module.FlowerbedPage)
)
const FishPondPage = Component.lazy("FishPondPage", () =>
  import("./features/fish-pond/fish-pond-page.ts").then((module) => module.FishPondPage)
)
const OddOneOutPage = Component.lazy("OddOneOutPage", () =>
  import("./features/odd-one-out/odd-one-out-page.ts").then((module) => module.OddOneOutPage)
)
const ColorBingoPage = Component.lazy("ColorBingoPage", () =>
  import("./features/color-bingo/color-bingo-page.ts").then((module) => module.ColorBingoPage)
)
const PaintPipesPage = Component.lazy("PaintPipesPage", () =>
  import("./features/paint-pipes/paint-pipes-page.ts").then((module) => module.PaintPipesPage)
)
const BubblePopPage = Component.lazy("BubblePopPage", () =>
  import("./features/bubble-pop/bubble-pop-page.ts").then((module) => module.BubblePopPage)
)
const HideAndSeekPage = Component.lazy("HideAndSeekPage", () =>
  import("./features/hide-and-seek/hide-and-seek-page.ts").then((module) => module.HideAndSeekPage)
)
const LinePicturesPage = Component.lazy("LinePicturesPage", () =>
  import("./features/line-pictures/line-pictures-page.ts").then((module) => module.LinePicturesPage)
)
const MazePage = Component.lazy("MazePage", () =>
  import("./features/maze/maze-page.ts").then((module) => module.MazePage)
)
const FinishThePicturePage = Component.lazy("FinishThePicturePage", () =>
  import("./features/finish-the-picture/finish-the-picture-page.ts").then((module) => module.FinishThePicturePage)
)
const GridCopyPage = Component.lazy("GridCopyPage", () =>
  import("./features/grid-copy/grid-copy-page.ts").then((module) => module.GridCopyPage)
)
const DrawItPage = Component.lazy("DrawItPage", () =>
  import("./features/draw-it/draw-it-page.ts").then((module) => module.DrawItPage)
)

export interface GameHandlers<M> {
  readonly back: () => M
  readonly preferences: (preferences: Preferences) => M
}

export const GamePage = <M>(h: Html.H<M>, game: GameId, preferences: Preferences, handlers: GameHandlers<M>) => {
  const props = { preferences }
  const onEmit = {
    RequestedBack: () => handlers.back(),
    RequestedPreferences: (event: { readonly preferences: Preferences }) => handlers.preferences(event.preferences)
  }
  const text = textFor(preferences.language)
  const fallback = (result: Component.Lazy.Result) => GameLoading(h, result._tag === "Failure", text)
  switch (game) {
    case "color-by-number":
      return ColorByNumberPage(h, { key: game, props, fallback })
    case "mystery-picture":
      return MysteryPicturePage(h, { key: game, props, fallback })
    case "mirror-drawing":
      return MirrorDrawingPage(h, { key: game, props, fallback })
    case "kaleidoscope":
      return KaleidoscopePage(h, { key: game, props, fallback })
    case "dot-to-dot":
      return DotToDotPage(h, { key: game, props, onEmit, fallback })
    case "trace-letters":
      return TraceLettersPage(h, { key: game, props, onEmit, fallback })
    case "scratch-art":
      return ScratchArtPage(h, { key: game, props, fallback })
    case "sticker-maker":
      return StickerMakerPage(h, { key: game, props, onEmit, fallback })
    case "coloring-book":
      return ColoringBookPage(h, { key: game, props, fallback })
    case "cards-and-masks":
      return CardsAndMasksPage(h, { key: game, props, fallback })
    case "jigsaw":
      return JigsawPage(h, { key: game, props, fallback })
    case "memory":
      return MemoryPage(h, { key: game, props, fallback })
    case "spot-the-difference":
      return SpotTheDifferencePage(h, { key: game, props, fallback })
    case "magic-brushes":
      return MagicBrushesPage(h, { key: game, props, fallback })
    case "garden-brush":
      return GardenBrushPage(h, { key: game, props, fallback })
    case "spin-art":
      return SpinArtPage(h, { key: game, props, fallback })
    case "marbling":
      return MarblingPage(h, { key: game, props, fallback })
    case "music-painting":
      return MusicPaintingPage(h, { key: game, props, onEmit, fallback })
    case "stained-glass":
      return StainedGlassPage(h, { key: game, props, fallback })
    case "bubble-print":
      return BubblePrintPage(h, { key: game, props, fallback })
    case "splatter":
      return SplatterPage(h, { key: game, props, fallback })
    case "stamp-prints":
      return StampPrintsPage(h, { key: game, props, fallback })
    case "watercolor":
      return WatercolorPage(h, { key: game, props, fallback })
    case "fold-and-snip":
      return FoldAndSnipPage(h, { key: game, props, fallback })
    case "color-wheel":
      return ColorWheelPage(h, { key: game, props, fallback })
    case "light-and-dark":
      return LightAndDarkPage(h, { key: game, props, fallback })
    case "warm-and-cool":
      return WarmAndCoolPage(h, { key: game, props, fallback })
    case "color-hunt":
      return ColorHuntPage(h, { key: game, props, onEmit, fallback })
    case "color-steps":
      return ColorStepsPage(h, { key: game, props, onEmit, fallback })
    case "color-words":
      return ColorWordsPage(h, { key: game, props, onEmit, fallback })
    case "letter-paint":
      return LetterPaintPage(h, { key: game, props, onEmit, fallback })
    case "opposites":
      return OppositesPage(h, { key: game, props, onEmit, fallback })
    case "switch-track":
      return SwitchTrackPage(h, { key: game, props, onEmit, fallback })
    case "tint-scale":
      return TintScalePage(h, { key: game, props, onEmit, fallback })
    case "sunbeam-split":
      return SunbeamSplitPage(h, { key: game, props, onEmit, fallback })
    case "loom-weaver":
      return LoomWeaverPage(h, { key: game, props, onEmit, fallback })
    case "lantern-ripple":
      return LanternRipplePage(h, { key: game, props, onEmit, fallback })
    case "color-conveyor":
      return ColorConveyorPage(h, { key: game, props, onEmit, fallback })
    case "neighbor-quilt":
      return NeighborQuiltPage(h, { key: game, props, onEmit, fallback })
    case "ink-press":
      return InkPressPage(h, { key: game, props, onEmit, fallback })
    case "painted-towers":
      return PaintedTowersPage(h, { key: game, props, onEmit, fallback })
    case "sneaky-shades":
      return SneakyShadesPage(h, { key: game, props, fallback })
    case "color-market":
      return ColorMarketPage(h, { key: game, props, onEmit, fallback })
    case "mood-stage":
      return MoodStagePage(h, { key: game, props, fallback })
    case "rainbow-road":
      return RainbowRoadPage(h, { key: game, props, onEmit, fallback })
    case "paint-drops":
      return PaintDropsPage(h, { key: game, props, onEmit, fallback })
    case "shape-mosaic":
      return ShapeMosaicPage(h, { key: game, props, onEmit, fallback })
    case "copy-cat-mosaic":
      return CopyCatMosaicPage(h, { key: game, props, onEmit, fallback })
    case "squiggle-together":
      return SquiggleTogetherPage(h, { key: game, props, onEmit, fallback })
    case "story-strips":
      return StoryStripsPage(h, { key: game, props, onEmit, fallback })
    case "treasure-map":
      return TreasureMapPage(h, { key: game, props, onEmit, fallback })
    case "shadow-puppets":
      return ShadowPuppetsPage(h, { key: game, props, onEmit, fallback })
    case "beat-painter":
      return BeatPainterPage(h, { key: game, props, fallback })
    case "freeze-paint":
      return FreezePaintPage(h, { key: game, props, fallback })
    case "bead-patterns":
      return BeadPatternsPage(h, { key: game, props, onEmit, fallback })
    case "echo-bells":
      return EchoBellsPage(h, { key: game, props, onEmit, fallback })
    case "color-sort":
      return ColorSortPage(h, { key: game, props, onEmit, fallback })
    case "real-colors":
      return RealColorsPage(h, { key: game, props, onEmit, fallback })
    case "rainbow-maker":
      return RainbowMakerPage(h, { key: game, props, onEmit, fallback })
    case "butterfly-wings":
      return ButterflyWingsPage(h, { key: game, props, onEmit, fallback })
    case "listen-and-color":
      return ListenAndColorPage(h, { key: game, props, onEmit, fallback })
    case "mandala":
      return MandalaPage(h, { key: game, props, onEmit, fallback })
    case "day-and-night":
      return DayAndNightPage(h, { key: game, props, onEmit, fallback })
    case "copy-the-colors":
      return CopyTheColorsPage(h, { key: game, props, onEmit, fallback })
    case "sunset-sky":
      return SunsetSkyPage(h, { key: game, props, onEmit, fallback })
    case "cake-bakery":
      return CakeBakeryPage(h, { key: game, props, onEmit, fallback })
    case "robot-workshop":
      return RobotWorkshopPage(h, { key: game, props, onEmit, fallback })
    case "snowman-stack":
      return SnowmanStackPage(h, { key: game, props, onEmit, fallback })
    case "kite-maker":
      return KiteMakerPage(h, { key: game, props, onEmit, fallback })
    case "pizza-maker":
      return PizzaMakerPage(h, { key: game, props, onEmit, fallback })
    case "puppet-maker":
      return PuppetMakerPage(h, { key: game, props, onEmit, fallback })
    case "flowerbed":
      return FlowerbedPage(h, { key: game, props, onEmit, fallback })
    case "fish-pond":
      return FishPondPage(h, { key: game, props, onEmit, fallback })
    case "odd-one-out":
      return OddOneOutPage(h, { key: game, props, onEmit, fallback })
    case "color-bingo":
      return ColorBingoPage(h, { key: game, props, onEmit, fallback })
    case "paint-pipes":
      return PaintPipesPage(h, { key: game, props, onEmit, fallback })
    case "bubble-pop":
      return BubblePopPage(h, { key: game, props, onEmit, fallback })
    case "hide-and-seek":
      return HideAndSeekPage(h, { key: game, props, onEmit, fallback })
    case "line-pictures":
      return LinePicturesPage(h, { key: game, props, onEmit, fallback })
    case "maze":
      return MazePage(h, { key: game, props, onEmit, fallback })
    case "finish-the-picture":
      return FinishThePicturePage(h, { key: game, props, onEmit, fallback })
    case "grid-copy":
      return GridCopyPage(h, { key: game, props, onEmit, fallback })
    case "draw-it":
      return DrawItPage(h, { key: game, props, onEmit, fallback })
  }
}
