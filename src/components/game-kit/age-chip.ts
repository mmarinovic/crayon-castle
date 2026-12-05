import type { Html } from "@effect/ui/html"
import { AgeBands, ageBandLabel, nextAgeBand } from "../../domain/age-band.ts"
import type { AgeBand } from "../../domain/age-band.ts"
import { fill } from "../../i18n/text.ts"
import { ui } from "../../styles/ui.ts"
import { Icon } from "../icon.ts"

const scalePress = "transition-transform duration-120 active:scale-95 motion-reduce:transition-none"

const CycleLooks = {
  label: `${ui.press} bg-butter shadow-hard-3 text-[0.95rem] whitespace-nowrap compact:px-2.5 compact:text-[0.85rem]`,
  butter: `${ui.press} bg-butter shadow-hard-2 font-display text-[1.05rem]`,
  lilac: `${scalePress} bg-lilac shadow-hard-2 font-display text-[1.05rem]`
} as const

export interface AgeCycleOptions<M> {
  readonly variant: "cycle"
  readonly look: keyof typeof CycleLooks
  readonly band: AgeBand
  readonly label: string
  readonly short?: string
  readonly title?: boolean
  readonly pick: (band: AgeBand) => M
}

export interface AgeMenuOptions<M> {
  readonly variant: "menu"
  readonly look: "grid" | "row"
  readonly band: AgeBand
  readonly open: boolean
  readonly label: string
  readonly groupLabel: string
  readonly bandLabel: (band: string) => string
  readonly help?: string
  readonly toggle: M
  readonly pick: (band: AgeBand) => M
}

export interface AgeButtonsOptions<M> {
  readonly variant: "buttons"
  readonly look: "segmented" | "pills"
  readonly band: AgeBand
  readonly groupLabel: string
  readonly bandLabel: (band: string) => string
  readonly pick: (band: AgeBand) => M
}

export type AgeChipOptions<M> = AgeCycleOptions<M> | AgeMenuOptions<M> | AgeButtonsOptions<M>

const Cycle = <M>(h: Html.H<M>, options: AgeCycleOptions<M>) => {
  const band = ageBandLabel(options.band)
  const label = fill(options.label, { band })
  return h.button
    .class(
      "flex-none inline-flex items-center gap-1.5 min-h-12 px-3 border-3 border-ink rounded-full leading-none",
      CycleLooks[options.look]
    )
    .attrs(
      options.title === true
        ? { type: "button", "aria-label": label, title: label }
        : { type: "button", "aria-label": label }
    )
    .on("click", options.pick(nextAgeBand(options.band)))
    .children(
      Icon(h, "person", "flex-none size-5"),
      h.span
        .class(options.look === "butter" && "tabular-nums")
        .children(options.short === undefined ? band : fill(options.short, { band }))
    )
}

const Menu = <M>(h: Html.H<M>, options: AgeMenuOptions<M>) => {
  const grid = options.look === "grid"
  const buttons = AgeBands.map((band) =>
    h.button
      .key(band)
      .class(
        grid
          ? `${ui.press} grid place-items-center min-h-14 border-3 border-ink rounded-2xl font-display text-[1.25rem] shadow-hard-2`
          : `${scalePress} min-h-11 min-w-12 px-2 rounded-full text-[0.95rem]`,
        band === options.band ? "bg-sun" : "bg-snow"
      )
      .attrs({
        type: "button",
        "aria-pressed": String(band === options.band),
        "aria-label": options.bandLabel(ageBandLabel(band))
      })
      .on("click", options.pick(band))
      .children(ageBandLabel(band))
  )
  const trigger = {
    type: "button",
    "aria-expanded": String(options.open),
    "aria-label": `${options.label}: ${options.bandLabel(ageBandLabel(options.band))}`
  }
  return h.div.class("relative flex items-center").children(
    h.button
      .class(
        "inline-flex items-center gap-1.5 min-h-12 px-3 border-3 border-ink rounded-full bg-lilac shadow-hard-2",
        grid ? `${ui.press} font-display text-[1.05rem] leading-none` : `${scalePress} text-[0.95rem] compact:px-2.5`,
        options.open && "bg-sun"
      )
      .attrs(options.help === undefined ? trigger : { ...trigger, title: options.help })
      .on("click", options.toggle)
      .children(Icon(h, "person", "size-5 flex-none"), h.span.children(ageBandLabel(options.band))),
    options.open &&
      h.div
        .class(
          "absolute top-[calc(100%+8px)] right-0 z-30 border-3 border-ink bg-card shadow-hard-5 motion-safe:animate-swirl",
          grid
            ? "flex flex-col gap-2 w-[min(300px,calc(100vw-32px))] p-3 rounded-3xl"
            : "flex items-center gap-1 p-1.5 rounded-full"
        )
        .attrs({ role: "group", "aria-label": options.groupLabel })
        .children(
          options.help !== undefined && h.p.class("m-0 text-muted text-[0.9rem] leading-snug").children(options.help),
          grid ? h.div.class("grid grid-cols-3 gap-2").children(buttons) : buttons
        )
  )
}

const Buttons = <M>(h: Html.H<M>, options: AgeButtonsOptions<M>) =>
  options.look === "segmented"
    ? h.div
        .class("flex items-center gap-1 p-1 rounded-2xl bg-snow")
        .attrs({ role: "group", "aria-label": options.groupLabel })
        .children(
          h.span
            .class("grid place-items-center size-8 text-muted compact:size-6")
            .children(Icon(h, "person", "size-5")),
          AgeBands.map((band) =>
            h.button
              .key(band)
              .class(
                scalePress,
                "min-w-12 h-12 px-2 rounded-xl border-2 font-display text-[1.05rem] leading-none compact:min-w-11 compact:h-11 compact:text-[0.95rem]",
                band === options.band ? "bg-sun border-ink shadow-hard-2" : "bg-transparent border-transparent"
              )
              .attrs({
                type: "button",
                "aria-pressed": String(band === options.band),
                "aria-label": options.bandLabel(ageBandLabel(band))
              })
              .on("click", options.pick(band))
              .children(ageBandLabel(band))
          )
        )
    : h.div
        .class("flex flex-wrap justify-center gap-2")
        .attrs({ role: "group", "aria-label": options.groupLabel })
        .children(
          AgeBands.map((band) =>
            h.button
              .key(band)
              .class(
                ui.press,
                "inline-flex items-center gap-1.5 min-h-12 px-3.5 border-3 border-ink rounded-full shadow-hard-2 text-[0.98rem] whitespace-nowrap compact:px-2.5 compact:text-[0.9rem]",
                band === options.band ? "bg-sun" : "bg-snow"
              )
              .attrs({ type: "button", "aria-pressed": String(band === options.band) })
              .on("click", options.pick(band))
              .children(Icon(h, "person", "size-5 flex-none"), options.bandLabel(ageBandLabel(band)))
          )
        )

export const AgeChip = <M>(h: Html.H<M>, options: AgeChipOptions<M>) =>
  options.variant === "cycle" ? Cycle(h, options) : options.variant === "menu" ? Menu(h, options) : Buttons(h, options)
