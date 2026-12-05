import type { Html } from "@effect/ui/html"
import { Icon } from "../icon.ts"
import type { IconName } from "../icon.ts"
import { AgeChip } from "./age-chip.ts"
import type { AgeBand } from "../../domain/age-band.ts"
import type { Text } from "../../i18n/text.ts"

export interface BrainBarOptions<M> {
  readonly band: AgeBand
  readonly ageLabel: string
  readonly bandLabel: (band: string) => string
  readonly onAge: (band: AgeBand) => M
  readonly beads: ReadonlyArray<string | null>
  readonly current: number
  readonly beadsLabel: string
  readonly level: number
  readonly levelLabel: string
}

export const BrainBar = <M>(h: Html.H<M>, options: BrainBarOptions<M>) =>
  h.div
    .class(
      "flex items-center justify-between gap-3 px-2.5 py-1.5 border-3 border-ink rounded-3xl bg-card shadow-hard compact:gap-2 compact:px-1.5 compact:py-1"
    )
    .children(
      AgeChip(h, {
        variant: "buttons",
        look: "segmented",
        band: options.band,
        groupLabel: options.ageLabel,
        bandLabel: options.bandLabel,
        pick: options.onAge
      }),
      h.div.class("flex items-center gap-2.5 min-w-0 compact:gap-1.5").children(
        h.span
          .class(
            "flex items-center gap-1 px-2.5 h-9 rounded-full bg-lilac border-2 border-ink font-display text-[1rem] leading-none compact:hidden"
          )
          .attr("aria-label", options.levelLabel)
          .children(Icon(h, "steps", "size-4"), String(options.level)),
        h.div
          .class("flex items-center gap-1.5 compact:gap-1")
          .attrs({ role: "img", "aria-label": options.beadsLabel })
          .children(
            options.beads.map((color, index) =>
              h.span
                .key(`bead-${index}`)
                .class(
                  "block size-5 rounded-full border-3 border-ink transition-transform duration-200 motion-reduce:transition-none compact:size-4 compact:border-2",
                  index === options.current && color === null && "scale-125 bg-sun motion-safe:animate-pulse",
                  color === null && index !== options.current && "bg-snow"
                )
                .style(color === null ? {} : { background: color })
            )
          )
      )
    )

export const IntroChip = <M>(h: Html.H<M>, icon: IconName, text: string) =>
  h.p
    .class(
      "m-0 self-center inline-flex items-center gap-2 max-w-full px-3.5 py-1.5 border-2 border-ink rounded-full bg-butter text-[0.98rem] leading-tight text-center compact:text-[0.9rem] compact:px-3"
    )
    .children(Icon(h, icon, "size-5 flex-none"), text)

export const crayonName = (text: Text, color: string): string => {
  const names: Readonly<Record<string, string>> = text.strings.crayons
  return names[color] ?? color
}
