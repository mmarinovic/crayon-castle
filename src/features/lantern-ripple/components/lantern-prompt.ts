import type { Html } from "@effect/ui/html"
import { Icon, IconPaths } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import { LanternPaints } from "../../../constants/lantern-ripple.ts"
import { isSequence } from "../../../engine/lantern-ripple.ts"
import type { LanternLevel, LanternTrial } from "../../../engine/lantern-ripple.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { LanternRippleMessage } from "../lantern-ripple-message.ts"
import type { LanternRippleModel } from "../lantern-ripple-message.ts"
import { colorName } from "./lantern-board.ts"

const promptOf = (
  model: LanternRippleModel,
  level: LanternLevel,
  text: Text
): { readonly icon: IconName; readonly label: string } | null => {
  const strings = text.strings.games["lantern-ripple"]
  switch (model.phase) {
    case "watch":
      return { icon: "eye", label: strings.watch }
    case "move":
      return level.mode === "backward"
        ? { icon: "rewind", label: strings.backwards }
        : { icon: "spin", label: strings.turning }
    case "answer":
      return level.mode === "backward"
        ? { icon: "rewind", label: strings.backwards }
        : { icon: "hand", label: strings.yourTurn }
    case "lit":
      return { icon: "sparkle", label: strings.bright }
    default:
      return null
  }
}

const PaintTray = (
  h: Html.H<LanternRippleMessage>,
  model: LanternRippleModel,
  trial: LanternTrial,
  enabled: boolean,
  text: Text
) =>
  h.div
    .key(`tray-${model.nudges}`)
    .class("flex items-center justify-center gap-2.5 compact:gap-2", model.nudges > 0 && "motion-safe:animate-swirl")
    .attrs({ role: "group", "aria-label": text.strings.ui.crayons })
    .children(
      trial.tray.map((color) => {
        const picked = model.picked === color
        return h.button
          .key(`paint-${color}`)
          .class(
            ui.press,
            "grid place-items-center size-14 border-4 border-ink rounded-full shadow-hard-3 disabled:opacity-40 compact:size-12",
            picked && "-translate-y-1.5 shadow-picked"
          )
          .style({ background: LanternPaints[color] ?? "" })
          .attrs({
            type: "button",
            "aria-pressed": String(picked),
            "aria-label": fill(text.strings.games["lantern-ripple"].pickColor, { color: colorName(text, color) })
          })
          .disabled(!enabled)
          .on("click", LanternRippleMessage.ClickedColor({ color }))
          .children(
            h.svg
              .class("size-7", picked ? "opacity-100" : "opacity-0")
              .attrs({ viewBox: "0 0 24 24", "aria-hidden": "true" })
              .children(
                h.path.attrs({
                  d: IconPaths.lantern,
                  fill: "none",
                  stroke: "currentColor",
                  "stroke-width": "2.4",
                  "stroke-linecap": "round",
                  "stroke-linejoin": "round"
                })
              )
          )
      })
    )

const LanternRow = (h: Html.H<LanternRippleMessage>) =>
  h.div
    .class("flex items-center justify-center gap-3 compact:gap-2")
    .attr("aria-hidden", "true")
    .children(
      LanternPaints.map((paint, index) =>
        h.span
          .key(`row-${index}`)
          .class(
            "grid place-items-center size-11 border-3 border-ink rounded-full motion-safe:animate-pulse compact:size-9"
          )
          .style({ background: paint, animationDelay: `${index * 180}ms` })
          .children(Icon(h, "lantern", "size-6 compact:size-5"))
      )
    )

export const LanternPrompt = (
  h: Html.H<LanternRippleMessage>,
  model: LanternRippleModel,
  level: LanternLevel,
  trial: LanternTrial,
  text: Text
) => {
  const prompt = promptOf(model, level, text)
  const tray = !isSequence(level.mode) && (model.phase === "answer" || model.phase === "move" || model.phase === "lit")
  return h.div
    .class(
      "flex items-center justify-center gap-3 min-h-[76px] px-3 py-2 border-3 border-ink rounded-4xl bg-card shadow-hard-3 compact:min-h-[68px] compact:px-2"
    )
    .attrs({ role: "status", "aria-live": "polite" })
    .children(
      tray
        ? PaintTray(h, model, trial, model.phase === "answer", text)
        : prompt === null
          ? LanternRow(h)
          : h.p
              .key(`prompt-${model.phase}-${model.trial}`)
              .class(
                "m-0 inline-flex items-center gap-2.5 font-display text-[1.6rem] leading-none motion-safe:animate-swirl compact:text-[1.3rem]"
              )
              .children(
                h.span
                  .class(
                    "grid place-items-center size-12 border-3 border-ink rounded-full bg-sun compact:size-10",
                    model.phase === "watch" && "motion-safe:animate-pulse",
                    model.phase === "answer" && "motion-safe:animate-bounce"
                  )
                  .children(Icon(h, prompt.icon, "size-7 compact:size-6")),
                prompt.label
              )
    )
}
