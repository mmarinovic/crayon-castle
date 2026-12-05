import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { panelLabel } from "../../../components/game-kit/pad-kit.ts"
import { GlassColors, JewelGlasses } from "../../../constants/stained-glass.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { StainedGlassMessage } from "../stained-glass-message.ts"
import type { StainedGlassModel } from "../stained-glass-message.ts"

const GlassSwatch = (h: Html.H<StainedGlassMessage>, glass: string, label: string, pressed: boolean) =>
  h.button
    .key(glass)
    .class(
      "flex-none size-14 p-0 border-3 border-ink rounded-full shadow-hard-2 tall:size-12 transition-transform duration-120 active:scale-90 motion-reduce:transition-none",
      pressed && "z-1 scale-110 shadow-picked"
    )
    .attrs({ type: "button", "aria-pressed": String(pressed), "aria-label": label, title: label })
    .style({
      background: `radial-gradient(circle at 32% 28%, ${GlassColors.shine} 0 14%, transparent 15%), radial-gradient(circle at 70% 75%, transparent 0 40%, ${GlassColors.gemShade} 75%), ${glass}`
    })
    .on("click", StainedGlassMessage.PickedGlass({ glass }))

export const PaneMeter = (h: Html.H<StainedGlassMessage>, filled: number, total: number, text: Text) => {
  const label = fill(text.strings.games["stained-glass"].progress, { filled, total })
  return h.div.class("flex flex-col gap-1.5 tall:hidden").children(
    h.div
      .class("relative h-6 overflow-hidden border-3 border-ink rounded-full bg-snow")
      .attrs({
        role: "progressbar",
        "aria-valuemin": "0",
        "aria-valuemax": String(total),
        "aria-valuenow": String(filled),
        "aria-label": label
      })
      .children(
        h.div
          .class("h-full bg-sun border-r-3 border-ink transition-[width] duration-300 motion-reduce:transition-none")
          .style({ width: `${Math.max((filled / Math.max(total, 1)) * 100, 4)}%` })
      ),
    h.p.class("m-0 text-muted text-[0.95rem]").children(label)
  )
}

const LeadTile = (h: Html.H<StainedGlassMessage>, pressed: boolean, label: string) =>
  h.button
    .key("lead")
    .class(
      "flex-none grid place-items-center size-14 border-3 border-ink rounded-2xl shadow-hard-2 tall:size-12",
      ui.press,
      pressed ? "bg-sun" : "bg-card"
    )
    .attrs({ type: "button", "aria-pressed": String(pressed), "aria-label": label, title: label })
    .on("click", StainedGlassMessage.ClickedLeadTool())
    .children(Icon(h, "pen", "size-7"))

export const Palette = (h: Html.H<StainedGlassMessage>, model: StainedGlassModel, text: Text) => {
  const strings = text.strings.games["stained-glass"]
  return h.div.class("flex flex-col gap-2").children(
    h.span.class(panelLabel, "tall:hidden").children(strings.glass),
    h.div
      .class(
        "grid grid-cols-[repeat(auto-fill,56px)] gap-3 p-1.5 tall:grid-flow-col tall:grid-cols-none tall:grid-rows-[repeat(2,48px)] tall:auto-cols-[48px] tall:gap-x-3 tall:gap-y-2 tall:overflow-x-auto tall:py-1.5 tall:px-2",
        ui.hideScrollbar
      )
      .attrs({ role: "group", "aria-label": strings.glass })
      .children(
        model.design === "custom" && LeadTile(h, model.tool === "lead", strings.leadTool),
        JewelGlasses.map((jewel) =>
          GlassSwatch(
            h,
            jewel.glass,
            jewel.id === "clear" ? strings.clearGlass : text.strings.crayons[jewel.id],
            model.tool === "glass" && model.glass === jewel.glass
          )
        )
      )
  )
}
