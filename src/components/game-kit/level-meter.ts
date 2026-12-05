import type { Html } from "@effect/ui/html"
import { Icon } from "../icon.ts"
import type { IconName } from "../icon.ts"

export type LevelMeterOptions = {
  readonly level: number
  readonly label: string
} & (
  | { readonly look: "pips"; readonly max: number }
  | { readonly look: "badge"; readonly bumped: boolean; readonly icon?: IconName; readonly caption?: string }
  | { readonly look: "streak"; readonly wins: number; readonly upAfter: number }
  | { readonly look: "climb"; readonly climbed: boolean }
)

const Pips = <M>(h: Html.H<M>, level: number, max: number) =>
  Array.from({ length: max }, (_, index) =>
    h.span
      .key(`pip-${index}`)
      .class(
        "rounded-full border-2 border-ink transition-transform duration-300 motion-reduce:transition-none",
        index + 1 === level ? "size-4 bg-sun scale-110" : "size-2.5",
        index + 1 < level ? "bg-mint" : index + 1 > level ? "bg-card" : ""
      )
  )

const badgeFrame =
  "flex-none inline-flex items-center min-h-12 pl-1.5 pr-3 border-3 border-ink rounded-full bg-sun font-display leading-none whitespace-nowrap shadow-hard-2"

const coin = "grid place-items-center size-8 rounded-full bg-card border-2 border-ink"

export const LevelMeter = <M>(h: Html.H<M>, options: LevelMeterOptions) => {
  const meter = { role: "img", "aria-label": options.label }
  switch (options.look) {
    case "pips":
      return h.div
        .class("flex items-center gap-1")
        .attrs(meter)
        .children(Pips(h, options.level, options.max))
    case "badge":
      return h.span
        .key(`level-${options.caption ?? options.level}`)
        .class(
          badgeFrame,
          options.caption === undefined
            ? "gap-1 text-[1.15rem] compact:pr-2.5"
            : "gap-1.5 text-[1.05rem] compact:pr-2 compact:text-[0.95rem]",
          options.bumped && "motion-safe:animate-swirl"
        )
        .attrs(meter)
        .children(
          h.span
            .class(coin, options.caption === undefined && "compact:size-6 compact:border-0 compact:bg-transparent")
            .children(Icon(h, options.icon ?? "sticker", "size-5")),
          options.caption ?? String(options.level)
        )
    case "climb":
      return h.span
        .key(`level-${options.level}-${options.climbed ? "up" : "same"}`)
        .class(
          "inline-flex items-center gap-1 h-10 pl-1.5 pr-3 border-3 border-ink rounded-full bg-card shadow-hard-2 font-display text-[1.25rem] leading-none compact:h-9",
          options.climbed && "bg-sun motion-safe:animate-swirl"
        )
        .attrs(meter)
        .children(Icon(h, "steps", "size-6 text-grape"), h.span.class("tabular-nums").children(String(options.level)))
    case "streak":
      return h.div
        .class(badgeFrame, "gap-2")
        .attrs(meter)
        .children(
          h.span.class(coin, "text-[1.1rem]").children(String(options.level)),
          h.span
            .class("flex gap-1")
            .children(
              Array.from({ length: options.upAfter }, (_, index) =>
                h.span
                  .key(`win-${index}`)
                  .class(
                    "size-3 rounded-full border-2 border-ink transition-colors duration-300",
                    index < options.wins ? "bg-card" : "bg-transparent"
                  )
              )
            )
        )
  }
}
