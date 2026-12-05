import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import { PaintCorners } from "../../../constants/palette.ts"
import { NoDrops, mixPaint } from "../../../engine/mix.ts"
import type { RainbowRoadMessage, RainbowRoadModel, Mode } from "../rainbow-road-message.ts"

export const tokenColor = (model: RainbowRoadModel, index: number): string =>
  mixPaint(model.tokens[index] ?? NoDrops, PaintCorners) ?? PaintCorners.white

export const playerIcon = (mode: Mode, index: number): IconName =>
  mode === "knight" && index === 1 ? "shield" : "person"

export const PlayerChip = (
  h: Html.H<RainbowRoadMessage>,
  options: { name: string; color: string; icon: IconName; position: number; current: boolean; key: string }
) =>
  h.div
    .key(options.key)
    .class(
      "flex items-center gap-2 min-h-12 pl-1.5 pr-3 py-1 border-3 border-ink rounded-full shadow-hard-2 transition-transform duration-200 motion-reduce:transition-none",
      options.current ? "bg-sun scale-105" : "bg-card"
    )
    .attr("aria-current", options.current ? "true" : undefined)
    .children(
      h.span
        .class("grid place-items-center flex-none size-9 border-3 border-ink rounded-full text-white")
        .style({ background: options.color })
        .children(Icon(h, options.icon, "size-5")),
      h.span.class("font-display text-[1.05rem] leading-none whitespace-nowrap").children(options.name),
      h.span
        .class(
          "grid place-items-center min-w-8 h-8 px-1.5 rounded-full bg-card border-2 border-ink font-display text-[1.05rem] leading-none"
        )
        .children(String(options.position))
    )
