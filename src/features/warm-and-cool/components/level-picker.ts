import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { GameHeader } from "../../../components/game-header.ts"
import { LevelCard, LevelGrid, pickerFrame, TipChip } from "../../../components/game-kit/learn-kit.ts"
import { AppConfig } from "../../../config.ts"
import { BasicCoolColors, BasicWarmColors, SortItemKinds, TrickyColors } from "../../../constants/warm-and-cool.ts"
import type { Preferences } from "../../../domain/preferences.ts"
import { crayonsFor, pictureSide, WarmCoolLevels } from "../../../engine/warm-and-cool.ts"
import type { WarmCoolLevel } from "../../../engine/warm-and-cool.ts"
import type { Text } from "../../../i18n/text.ts"
import { WarmAndCoolMessage } from "../warm-and-cool-message.ts"
import { strings } from "./color-words.ts"
import { PaintScene, ScenePaths } from "./paint-scene.ts"
import { ItemArt } from "./sort-items.ts"

const config = AppConfig.warmAndCool

const LevelTones: Readonly<Record<WarmCoolLevel, string>> = {
  basics: "bg-butter",
  tricky: "bg-blush",
  "warm-picture": "bg-sun",
  "cool-picture": "bg-baby"
}

const LevelArt = <C extends View.Children<WarmAndCoolMessage>>(
  h: Html.H<WarmAndCoolMessage>,
  level: WarmCoolLevel,
  children: C
) => h.span.key(level).class("grid place-items-center size-full").children(children)

const ArtFor = (h: Html.H<WarmAndCoolMessage>, level: WarmCoolLevel) => {
  if (level === "warm-picture" || level === "cool-picture") {
    const side = pictureSide(level)
    const palette = crayonsFor(side, config.bounds)
    return LevelArt(h, level, [
      PaintScene(h, {
        side,
        fills: ScenePaths[side].map((_, index) => palette[(index * 5) % palette.length] ?? ""),
        fresh: null,
        label: "",
        partLabel: () => "",
        onPaint: null
      })
    ])
  }
  const colors =
    level === "basics"
      ? [BasicWarmColors[0], BasicWarmColors[1], BasicCoolColors[0], BasicCoolColors[1]]
      : [TrickyColors[0], TrickyColors[2], TrickyColors[4], TrickyColors[5]]
  return LevelArt(h, level, [
    h.span
      .key("pair")
      .class("grid grid-cols-2 gap-2 w-[84%]")
      .children(
        colors.map((color, index) =>
          h.span
            .key(String(index))
            .class("block aspect-square")
            .children(ItemArt(h, SortItemKinds[index % SortItemKinds.length] ?? "balloon", color ?? ""))
        )
      )
  ])
}

export const Picker = (
  h: Html.H<WarmAndCoolMessage>,
  won: ReadonlyArray<string>,
  text: Text,
  preferences: Preferences
) => {
  const s = strings(text)
  return h.main.class(pickerFrame).children(
    GameHeader(h, {
      text,
      title: text.strings.apps["warm-and-cool"].name,
      speak: { text: text.strings.games["warm-and-cool"].intro, preferences }
    }),
    h.div.class("-mt-1").children(TipChip(h, s.intro)),
    LevelGrid(h, {
      label: s.pick,
      columns: 4,
      children: WarmCoolLevels.map((level, index) =>
        LevelCard(h, {
          key: level,
          number: index + 1,
          title: s.levels[level],
          tip: s.tips[level],
          done: won.includes(level),
          doneLabel: s.sorted,
          tone: LevelTones[level],
          message: WarmAndCoolMessage.PickedLevel({ level }),
          art: [ArtFor(h, level)]
        })
      )
    })
  )
}
