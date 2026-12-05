import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { config, sunAt } from "../../../board/glass-geometry.ts"
import { clamp } from "../../../engine/geometry.ts"
import type { Text } from "../../../i18n/text.ts"
import { StainedGlassMessage } from "../stained-glass-message.ts"
import type { StainedGlassModel } from "../stained-glass-message.ts"

export const LightSwitch = (h: Html.H<StainedGlassMessage>, night: boolean, text: Text) => {
  const strings = text.strings.games["stained-glass"]
  const option = (pressed: boolean, label: string, icon: "sunny" | "moonlit", message: StainedGlassMessage) =>
    h.button
      .class(
        "grid place-items-center size-12 rounded-full transition-colors duration-150 motion-reduce:transition-none compact:size-11",
        pressed ? "bg-sun text-ink" : "bg-transparent text-white"
      )
      .attrs({ type: "button", "aria-pressed": String(pressed), "aria-label": label, title: label })
      .on("click", message)
      .children(Icon(h, icon, "size-7"))
  return h.div
    .class(
      "absolute left-[3%] bottom-[2.5%] flex gap-1 p-1 border-3 border-ink rounded-full bg-ink/75 shadow-hard-3 backdrop-blur-sm"
    )
    .attrs({ role: "group", "aria-label": `${strings.sunLight} / ${strings.moonLight}` })
    .children(
      option(!night, strings.sunLight, "sunny", StainedGlassMessage.ClickedSun()),
      option(night, strings.moonLight, "moonlit", StainedGlassMessage.ClickedMoon())
    )
}

export const SunNudge = (h: Html.H<StainedGlassMessage>, model: StainedGlassModel, text: Text) => {
  const spot = sunAt(model.sun)
  const strings = text.strings.games["stained-glass"]
  return h.p
    .class(
      "absolute m-0 px-3 py-1 -translate-x-1/2 border-3 border-ink rounded-full bg-sun font-display text-[1rem] whitespace-nowrap shadow-hard-2 pointer-events-none motion-safe:animate-bounce compact:text-[0.85rem]"
    )
    .style({
      left: `${clamp((spot.x / config.scene.width) * 100, 20, 80)}%`,
      top: `${((spot.y + config.sunRadius + 26) / config.scene.height) * 100}%`
    })
    .attr("role", "status")
    .children(model.night ? strings.dragMoon : strings.dragSun)
}
