import type { Html } from "@effect/ui/html"
import { Icon, IconPaths } from "../../../components/icon.ts"
import { PlayerTokens } from "../../../constants/squiggle-together.ts"
import type { SquigglePlayer } from "../../../engine/squiggle-together.ts"

const tokenSizes = {
  small: { frame: "size-12 border-3 shadow-hard-2", icon: "size-7" },
  medium: { frame: "size-16 border-3 shadow-hard-3", icon: "size-9" },
  big: { frame: "size-32 border-4 shadow-hard-5 compact:size-28", icon: "size-18 compact:size-16" }
} as const

export const PlayerToken = <M>(h: Html.H<M>, player: SquigglePlayer, size: keyof typeof tokenSizes) =>
  h.span
    .class("grid place-items-center flex-none rounded-full border-ink text-white", tokenSizes[size].frame)
    .style({ background: PlayerTokens[player].ink })
    .attr("aria-hidden", "true")
    .children(
      h.svg
        .class(tokenSizes[size].icon)
        .attrs({ viewBox: "0 0 24 24", "aria-hidden": "true" })
        .children(
          h.path.attrs({
            d: player === "star" ? IconPaths.sticker : IconPaths.heart,
            fill: "currentColor",
            stroke: "currentColor",
            "stroke-width": "1.6",
            "stroke-linejoin": "round"
          })
        )
    )

export const CastleToken = <M>(h: Html.H<M>, size: keyof typeof tokenSizes) =>
  h.span
    .class("grid place-items-center flex-none rounded-full border-ink bg-sun text-ink", tokenSizes[size].frame)
    .attr("aria-hidden", "true")
    .children(Icon(h, "castle", tokenSizes[size].icon))
