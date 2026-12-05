import type { Html } from "@effect/ui/html"
import { OrientedLayout } from "../../../components/oriented.ts"
import { AppConfig } from "../../../config.ts"
import { LanternPaintNames } from "../../../constants/lantern-ripple.ts"
import { expectedNext, lanternLights, turnedSpot } from "../../../engine/lantern-ripple.ts"
import type { LanternLevel, LanternTrial } from "../../../engine/lantern-ripple.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { LanternRippleMessage } from "../lantern-ripple-message.ts"
import type { LanternRippleModel } from "../lantern-ripple-message.ts"
import { LanternSceneView, skyGeometry, spotOnScreen } from "./lantern-scene.ts"
import type { Layout } from "./lantern-scene.ts"

const config = AppConfig.lanternRipple

export const colorName = (text: Text, color: number): string =>
  text.strings.games["lantern-ripple"].colors[LanternPaintNames[color] ?? "red"]

const SpotButtons = (
  h: Html.H<LanternRippleMessage>,
  layout: Layout,
  model: LanternRippleModel,
  level: LanternLevel,
  trial: LanternTrial,
  text: Text
) => {
  const g = skyGeometry(layout)
  const quarter = model.turned ? trial.quarter : 0
  const size = g.cell * config.spotScale
  const enabled = model.phase === "answer"
  return Array.from({ length: level.rows * level.cols }, (_, spot) => {
    const at = spotOnScreen(level, g, spot, quarter)
    const visible = quarter === 0 || level.rows !== level.cols ? spot : turnedSpot(spot, level.cols, quarter)
    const lit = model.lit.includes(spot)
    const color = trial.lanterns.find((item) => item.spot === spot)?.color
    const label =
      lit && color !== undefined
        ? fill(text.strings.games["lantern-ripple"].litLantern, { number: visible + 1, color: colorName(text, color) })
        : fill(text.strings.games["lantern-ripple"].lantern, { number: visible + 1 })
    return h.button
      .key(`spot-${spot}`)
      .class(
        "absolute rounded-full bg-transparent focus-visible:outline-4 focus-visible:outline-sun",
        enabled && !lit ? "cursor-pointer" : "pointer-events-none"
      )
      .style({
        left: `${(((at.x - size / 2) / g.width) * 100).toFixed(2)}%`,
        top: `${(((at.y - size / 2) / g.height) * 100).toFixed(2)}%`,
        width: `${((size / g.width) * 100).toFixed(2)}%`,
        height: `${((size / g.height) * 100).toFixed(2)}%`
      })
      .attrs({ type: "button", "aria-label": label })
      .disabled(!enabled || lit)
      .on("click", LanternRippleMessage.ClickedLantern({ spot }))
  })
}

export const LanternBoard = (
  h: Html.H<LanternRippleMessage>,
  model: LanternRippleModel,
  level: LanternLevel,
  trial: LanternTrial,
  text: Text
) => {
  const views = lanternLights(trial, level, model, config.hintAfter)
  const quarter = model.turned ? trial.quarter : 0
  const frame = (layout: Layout) => {
    const g = skyGeometry(layout)
    return h.div
      .key(layout)
      .class(
        "relative overflow-hidden border-4 border-ink rounded-5xl shadow-hard-5 bg-ink compact:rounded-3xl compact:shadow-hard-3",
        layout === "wide" ? "tall:hidden" : "hidden tall:block"
      )
      .style({
        aspectRatio: `${g.width} / ${g.height}`,
        width: `min(100cqw, calc(100cqh * ${(g.width / g.height).toFixed(4)}))`
      })
      .attrs({
        "data-phase": model.phase,
        "data-next": String(expectedNext(trial, level.mode, model.lit)?.spot ?? ""),
        "data-color": String(expectedNext(trial, level.mode, model.lit)?.color ?? "")
      })
      .children(
        LanternSceneView(h, {
          layout,
          level,
          lanterns: views,
          quarter,
          turnMs: config.turnMs,
          rewind: model.phase === "move" && level.mode === "backward" ? `rewind-${model.round}-${model.trial}` : null,
          sparks:
            model.phase === "lit" || model.phase === "done"
              ? `sparks-${model.round}-${model.trial}-${model.phase}`
              : null,
          ripples: model.lit.flatMap((spot) => {
            const color = trial.lanterns.find((item) => item.spot === spot)?.color
            return color === undefined ? [] : [{ key: `ripple-${model.round}-${model.trial}-${spot}`, spot, color }]
          }),
          label: text.strings.games["lantern-ripple"].stage
        }),
        SpotButtons(h, layout, model, level, trial, text)
      )
  }
  return h.div
    .class("relative flex-1 min-h-0 w-full grid place-items-center @container-size")
    .children(OrientedLayout(h, frame("wide"), frame("tall")))
}
