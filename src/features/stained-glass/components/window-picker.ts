import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { DemoGlass, GlassColors } from "../../../constants/stained-glass.ts"
import { WindowDesigns } from "../../../engine/stained-glass.ts"
import type { WindowDesign } from "../../../engine/stained-glass.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { archOutline, panesOf, pointsOf, windowBox } from "../../../board/glass-geometry.ts"
import { StainedGlassMessage } from "../stained-glass-message.ts"
import { White } from "../../../constants/basic-colors.ts"

const pad = 26
const viewBox = `${-pad} ${-pad} ${windowBox.width + pad * 2} ${windowBox.height + pad * 2}`
const outline = pointsOf(archOutline)

const Preview = (h: Html.H<StainedGlassMessage>, design: WindowDesign) => {
  const panes = panesOf(design, [])
  return h.svg
    .class("size-full")
    .attrs({ viewBox, "aria-hidden": "true" })
    .children(
      h.polygon.attrs({
        points: outline,
        fill: GlassColors.emptyGlass,
        stroke: GlassColors.frame,
        "stroke-width": "40",
        "stroke-linejoin": "round"
      }),
      panes.map((pane, index) =>
        h.polygon.key(String(index)).attrs({
          points: pointsOf(pane),
          fill: design === "custom" ? GlassColors.emptyGlass : (DemoGlass[(index * 5) % DemoGlass.length] ?? White),
          stroke: GlassColors.lead,
          "stroke-width": "8",
          "stroke-linejoin": "round"
        })
      ),
      h.polygon.attrs({ points: outline, fill: "none", stroke: GlassColors.lead, "stroke-width": "10" })
    )
}

const DesignCard = (h: Html.H<StainedGlassMessage>, design: WindowDesign, text: Text) => {
  const name = text.strings.games["stained-glass"][design]
  return h.button
    .key(design)
    .class(
      ui.card,
      design === "custom" ? "bg-butter" : "bg-card",
      "items-stretch focus-visible:outline-4 focus-visible:outline-sky"
    )
    .attrs({ type: "button", "aria-label": name })
    .on("click", StainedGlassMessage.PickedDesign({ design }))
    .children(
      h.span
        .class(
          "relative grid place-items-center aspect-[5/6] overflow-hidden rounded-xl border-3 border-ink bg-snow p-2"
        )
        .children(
          Preview(h, design),
          design === "custom" &&
            h.span
              .class(
                "absolute right-2 bottom-2 grid place-items-center size-11 rounded-full bg-sun border-3 border-ink shadow-hard-2"
              )
              .children(Icon(h, "pen", "size-6"))
        ),
      h.span.class(ui.cardName, "text-center").children(name)
    )
}

export const WindowPicker = (h: Html.H<StainedGlassMessage>, text: Text) =>
  h.div
    .class("grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-5 narrow:grid-cols-2 narrow:gap-3.5")
    .children(WindowDesigns.map((design) => DesignCard(h, design, text)))
