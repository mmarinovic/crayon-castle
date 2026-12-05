import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Icon } from "../icon.ts"
import type { IconName } from "../icon.ts"
import { AgeChip } from "./age-chip.ts"
import type { AgeBand } from "../../domain/age-band.ts"
import { button, ui } from "../../styles/ui.ts"

export const RhythmReadyCard = <M>(
  h: Html.H<M>,
  options: {
    readonly icon: IconName
    readonly line: string
    readonly startLabel: string
    readonly onStart: M
    readonly band: AgeBand
    readonly bandLabel: (band: string) => string
    readonly agePick: string
    readonly onAge: (band: AgeBand) => M
    readonly together: string
    readonly speak?: { readonly label: string; readonly message: M } | undefined
  }
) =>
  h.div
    .class(
      "absolute inset-0 z-10 grid place-items-center p-3 bg-bg/55 backdrop-blur-[2px] pointer-events-auto compact:p-2"
    )
    .children(
      h.div
        .class(
          "flex flex-col items-center gap-3.5 w-[min(430px,100%)] max-h-full overflow-y-auto p-5 border-4 border-ink rounded-5xl bg-card shadow-hard-8 text-center motion-safe:animate-swirl compact:gap-2.5 compact:p-4",
          ui.hideScrollbar
        )
        .children(
          h.span
            .class(
              "grid place-items-center size-20 rounded-full border-3 border-ink bg-sun shadow-hard-3 motion-safe:animate-bounce compact:size-16"
            )
            .children(Icon(h, options.icon, "size-11 compact:size-9")),
          h.div
            .class("flex items-center justify-center gap-2")
            .children(
              h.p
                .class("m-0 font-display text-[1.45rem] leading-tight text-balance compact:text-[1.2rem]")
                .children(options.line),
              options.speak !== undefined && SpeakButton(h, options.speak)
            ),
          h.button
            .class(
              button("primary", "gap-3"),
              "justify-center w-full min-h-16 font-display text-[1.45rem] compact:min-h-14 compact:text-[1.25rem]"
            )
            .attrs({ type: "button" })
            .on("click", options.onStart)
            .children(Icon(h, "play", "size-8 flex-none"), h.span.children(options.startLabel)),
          AgeChip(h, {
            variant: "buttons",
            look: "pills",
            band: options.band,
            groupLabel: options.agePick,
            bandLabel: options.bandLabel,
            pick: options.onAge
          }),
          TipLine(h, options.together)
        )
    )

export const TipLine = <M>(h: Html.H<M>, text: string) =>
  h.p
    .class(
      "m-0 flex items-start gap-2 px-3 py-2 rounded-2xl bg-lilac text-left text-muted text-[0.92rem] leading-snug compact:text-[0.85rem]"
    )
    .children(Icon(h, "players", "size-5 flex-none mt-0.5 text-grape"), h.span.children(text))

export const PraiseLine = <M>(h: Html.H<M>, text: string, speak?: { readonly label: string; readonly message: M }) =>
  h.div
    .key(text)
    .class(
      "flex items-center gap-2 px-3 py-2 border-3 border-ink rounded-3xl bg-butter motion-safe:animate-swirl tall:py-1.5"
    )
    .attr("role", "status")
    .children(
      h.p
        .class("flex-1 m-0 font-display text-[1.2rem] leading-tight text-center text-balance tall:text-[1.05rem]")
        .children(text),
      speak !== undefined && SpeakButton(h, speak)
    )

export const PromptHint = <M>(
  h: Html.H<M>,
  options: {
    readonly text: string
    readonly speak?: { readonly label: string; readonly message: M } | undefined
  }
) =>
  h.div
    .key(options.text)
    .class(
      "absolute left-1/2 bottom-[4%] -translate-x-1/2 flex items-center gap-2 w-max max-w-[92%] py-1.5 pr-1.5 pl-4 border-3 border-ink rounded-full bg-sun shadow-hard-3 motion-safe:animate-swirl",
      options.speak === undefined && "pr-4 py-2"
    )
    .attr("role", "status")
    .children(
      h.p
        .class("m-0 font-display text-[1.1rem] leading-tight text-center text-balance compact:text-[0.95rem]")
        .children(options.text),
      options.speak !== undefined && h.span.class("pointer-events-auto").children(SpeakButton(h, options.speak))
    )

export const SpeakButton = <M>(h: Html.H<M>, options: { readonly label: string; readonly message: M }) =>
  h.button
    .class(
      ui.press,
      "grid place-items-center flex-none size-12 border-3 border-ink rounded-full bg-card shadow-hard-3 text-ink"
    )
    .attrs({ type: "button", "aria-label": options.label, title: options.label })
    .on("click", options.message)
    .children(Icon(h, "soundOn", "size-6"))

export const RailBlock = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: { readonly label: string; readonly children: C }
) =>
  h.div
    .class("flex flex-col gap-2")
    .children(
      h.span.class("text-muted font-display text-[0.78rem] tracking-[0.08em] uppercase").children(options.label),
      options.children
    )
