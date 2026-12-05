import type { Html } from "@effect/ui/html"
import { GameHeader } from "../../../components/game-header.ts"
import { LevelCard, LevelGrid, pickerFrame, TipChip } from "../../../components/game-kit/learn-kit.ts"
import { AppConfig } from "../../../config.ts"
import { MatchRounds, ShadePaintColors, shadeHueColor } from "../../../constants/light-and-dark.ts"
import type { Preferences } from "../../../domain/preferences.ts"
import { isModeDone, ladder, paintJar } from "../../../engine/light-and-dark.ts"
import type { Text } from "../../../i18n/text.ts"
import { LightAndDarkMessage, Modes } from "../light-and-dark-message.ts"
import type { Mode } from "../light-and-dark-message.ts"
import { JarArt } from "./jars.ts"

const config = AppConfig.lightAndDark
const paints = { ...ShadePaintColors, baseParts: config.baseParts }

const ModeTones: Readonly<Record<Mode, string>> = { make: "bg-butter", order: "bg-baby", match: "bg-blush" }

const ModeArt = (h: Html.H<LightAndDarkMessage>, mode: Mode) => {
  const red = shadeHueColor("red")
  const blue = shadeHueColor("blue")
  const purple = shadeHueColor("purple")
  const jars =
    mode === "make"
      ? [paintJar(red, { white: 3, black: 0 }, paints), red, paintJar(red, { white: 0, black: 2 }, paints)]
      : mode === "order"
        ? ladder(blue, 4, config.range, paints)
        : [paintJar(purple, { white: 2, black: 0 }, paints), paintJar(purple, { white: 2, black: 0 }, paints)]
  return h.span
    .class("flex items-end justify-center gap-1.5 w-[86%]")
    .children(jars.map((color, index) => h.span.key(String(index)).class("flex-1 min-w-0").children(JarArt(h, color))))
}

export const ModePicker = (
  h: Html.H<LightAndDarkMessage>,
  won: ReadonlyArray<string>,
  text: Text,
  preferences: Preferences
) => {
  const s = text.strings.games["light-and-dark"]
  return h.main.class(pickerFrame).children(
    GameHeader(h, {
      text,
      title: text.strings.apps["light-and-dark"].name,
      speak: { text: s.intro, preferences }
    }),
    h.div.class("-mt-1").children(TipChip(h, s.intro)),
    LevelGrid(h, {
      label: s.pick,
      columns: 3,
      children: Modes.map((mode, index) =>
        LevelCard(h, {
          key: mode,
          number: index + 1,
          title: s.modes[mode],
          tip: s.tips[mode],
          done: isModeDone(mode, won, config.orderCounts, MatchRounds.length),
          doneLabel: s.lineDone,
          tone: ModeTones[mode],
          message: LightAndDarkMessage.PickedMode({ mode }),
          art: [ModeArt(h, mode)]
        })
      )
    })
  )
}
