import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { isChiral, placedCount } from "../../../engine/shape-mosaic.ts"
import type { Text } from "../../../i18n/text.ts"
import { PlayRail, RailButton, RailDivider } from "../../../components/game-kit/rail-layout.ts"
import { SoundRailButton } from "../../../components/game-kit/sound-toggle.ts"
import { ShapeMosaicMessage } from "../shape-mosaic-message.ts"
import type { ShapeMosaicModel } from "../shape-mosaic-message.ts"
import { dealtLevel, selectedPiece } from "./mosaic-board.ts"

const Game = "shape-mosaic" as const
const config = AppConfig.shapeMosaic

export const MosaicRail = (h: Html.H<ShapeMosaicMessage>, model: ShapeMosaicModel, text: Text, sound: boolean) => {
  const strings = text.strings.games[Game]
  const playing = model.phase === "playing"
  const selected = selectedPiece(model)
  return PlayRail(h).children(
    model.phase === "free"
      ? [
          RailButton(h, {
            icon: "spinRight",
            label: strings.turn,
            message: ShapeMosaicMessage.ClickedTurn(),
            disabled: selected === undefined
          }),
          RailButton(h, { icon: "trash", label: strings.clear, message: ShapeMosaicMessage.ClickedClear() }),
          RailButton(h, {
            icon: "gallery",
            label: strings.save,
            message: ShapeMosaicMessage.ClickedSave(),
            disabled: placedCount(model.pieces) === 0
          }),
          RailButton(h, { icon: "shapes", label: strings.puzzles, message: ShapeMosaicMessage.ClickedPuzzles() })
        ]
      : [
          RailButton(h, {
            icon: "spinRight",
            label: strings.turn,
            message: ShapeMosaicMessage.ClickedTurn(),
            disabled: !playing || selected === undefined
          }),
          dealtLevel(model).flips &&
            RailButton(h, {
              icon: "flipShape",
              label: strings.flip,
              message: ShapeMosaicMessage.ClickedFlip(),
              disabled: !playing || selected === undefined || !isChiral(selected.shape)
            }),
          RailButton(h, {
            icon: "bulb",
            label: strings.hint,
            message: ShapeMosaicMessage.ClickedHint(),
            disabled: !playing,
            glow: playing && model.misses >= config.hintAfterMisses && model.hintSlot === null
          }),
          RailButton(h, { icon: "pen", label: strings.makeOwn, message: ShapeMosaicMessage.ClickedFree() })
        ],
    RailDivider(h),
    SoundRailButton(h, { sound, text, toggled: ShapeMosaicMessage.ToggledSound })
  )
}
