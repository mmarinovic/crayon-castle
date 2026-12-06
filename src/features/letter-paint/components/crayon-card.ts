import type { Html } from "@effect/ui/html"
import { CrayonArt } from "../../../components/game-kit/crayon-row.ts"
import type { HexColor } from "../../../domain/coloring.ts"

export interface CrayonCardChoice {
  readonly id: string
  readonly ink: HexColor
  readonly name: string
  readonly first: string
}

export const CrayonCards = <M>(
  h: Html.H<M>,
  options: {
    readonly label: string
    readonly choices: ReadonlyArray<CrayonCardChoice>
    readonly picked: string | null
    readonly missed: string | null
    readonly oops: number
    readonly disabled: boolean
    readonly pick: (id: string) => M
  }
) =>
  h.div
    .class("flex flex-wrap items-stretch justify-center content-center gap-[clamp(8px,2cqw,16px)] w-full px-1")
    .attrs({ role: "group", "aria-label": options.label })
    .children(
      options.choices.map((choice) =>
        h.button
          .key(`${choice.id}-${options.missed === choice.id ? options.oops : 0}`)
          .class(
            "flex items-center gap-[clamp(6px,1.5cqw,12px)] w-[clamp(132px,42cqw,204px)] min-h-14 px-[clamp(8px,2cqw,14px)] py-1.5 border-3 border-ink rounded-3xl shadow-hard-3 text-left text-ink transition-transform duration-150 motion-reduce:transition-none",
            options.picked === choice.id
              ? "bg-butter -translate-y-1 motion-safe:animate-bounce"
              : options.missed === choice.id
                ? "bg-blush motion-safe:animate-swirl"
                : "bg-card active:scale-95",
            options.picked !== null && options.picked !== choice.id && "opacity-60"
          )
          .attrs({ type: "button", "aria-label": choice.name, "aria-pressed": String(options.picked === choice.id) })
          .disabled(options.disabled)
          .on("click", options.pick(choice.id))
          .children(
            h.span.class("shrink-0 h-[clamp(52px,11cqh,84px)] aspect-[40/100]").children(CrayonArt(h, choice.ink)),
            h.span
              .class("min-w-0 font-display text-[clamp(15px,3.8cqw,22px)] leading-tight break-words")
              .attrs({ "aria-hidden": "true" })
              .children(
                h.span.class("text-[1.45em] font-black leading-none").children(choice.first),
                h.span.class("opacity-75").children(choice.name.slice(choice.first.length))
              )
          )
      )
    )
