import type { Html } from "@effect/ui/html"
import { GameHeader } from "../../../components/game-header.ts"
import { TipChip } from "../../../components/game-kit/learn-kit.ts"
import { PanelLayout } from "../../../components/game-kit/panel-layout.ts"
import type { Preferences } from "../../../domain/preferences.ts"
import { isSortLevel, pictureSide } from "../../../engine/warm-and-cool.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { WarmAndCoolMessage } from "../warm-and-cool-message.ts"
import type { WarmAndCoolModel } from "../warm-and-cool-message.ts"
import { strings } from "./color-words.ts"
import { PaintScene } from "./paint-scene.ts"
import { SidePanel } from "./side-panel.ts"
import { SortStage } from "./sort-stage.ts"

export const Playing = (
  h: Html.H<WarmAndCoolMessage>,
  model: WarmAndCoolModel,
  text: Text,
  preferences: Preferences
) => {
  const s = strings(text)
  const level = model.level ?? "basics"
  return PanelLayout(h, {
    onDrop: ({ item, target }) => WarmAndCoolMessage.DroppedItem({ item, target }),
    header: [
      GameHeader(h, {
        text,
        title: text.strings.apps["warm-and-cool"].name,
        speak: { text: text.strings.games["warm-and-cool"].intro, preferences }
      }),
      TipChip(h, s.tips[level], "bulb")
    ],
    stage: [
      isSortLevel(level)
        ? SortStage(h, model, text)
        : PaintScene(h, {
            side: pictureSide(level),
            fills: model.fills,
            fresh: model.fresh,
            label: s.picture,
            partLabel: (index) => fill(s.part, { number: index + 1 }),
            onPaint: (index) => WarmAndCoolMessage.PaintedPart({ index })
          })
    ],
    side: SidePanel(h, model, text)
  })
}
