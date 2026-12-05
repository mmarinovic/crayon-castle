import type { Html } from "@effect/ui/html"
import { GameHeader } from "../../../components/game-header.ts"
import { LevelCard, LevelGrid, pickerFrame, TipChip } from "../../../components/game-kit/learn-kit.ts"
import type { Preferences } from "../../../domain/preferences.ts"
import { WheelColorIds, WheelLevels } from "../../../engine/color-wheel.ts"
import type { WheelColorId, WheelLevel } from "../../../engine/color-wheel.ts"
import type { Text } from "../../../i18n/text.ts"
import { ColorWheelMessage } from "../color-wheel-message.ts"
import { WheelArt } from "./wheel-board.ts"

const LevelTones: Readonly<Record<WheelLevel, string>> = {
  primaries: "bg-butter",
  secondaries: "bg-blush",
  tertiaries: "bg-baby",
  friends: "bg-leaf"
}

const LevelArt: Readonly<Record<WheelLevel, ReadonlyArray<WheelColorId>>> = {
  primaries: ["red", "yellow", "blue"],
  secondaries: ["red", "orange", "yellow", "green", "blue", "purple"],
  tertiaries: WheelColorIds,
  friends: WheelColorIds
}

export const Picker = (
  h: Html.H<ColorWheelMessage>,
  won: ReadonlyArray<string>,
  text: Text,
  preferences: Preferences
) => {
  const strings = text.strings.games["color-wheel"]
  return h.main.class(pickerFrame).children(
    GameHeader(h, {
      text,
      title: text.strings.apps["color-wheel"].name,
      speak: { text: text.strings.games["color-wheel"].intro, preferences }
    }),
    h.div.class("-mt-1").children(TipChip(h, strings.intro)),
    LevelGrid(h, {
      label: strings.pick,
      columns: 4,
      children: WheelLevels.map((level, index) =>
        LevelCard(h, {
          key: level,
          number: index + 1,
          title: strings.levels[level],
          tip: strings.tips[level],
          done: won.includes(level),
          doneLabel: strings.levelDone,
          tone: LevelTones[level],
          message: ColorWheelMessage.PickedLevel({ level }),
          art: [WheelArt(h, LevelArt[level], level === "friends" ? ["red", "green"] : null)]
        })
      )
    })
  )
}
