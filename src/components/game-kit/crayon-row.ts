import type { Html } from "@effect/ui/html"
import { Ink } from "../../constants/brand.ts"
import { White } from "../../constants/basic-colors.ts"
import type { HexColor } from "../../domain/coloring.ts"

export interface CrayonChoice {
  readonly id: string
  readonly ink: HexColor
  readonly label: string
}

export const CrayonArt = <M>(h: Html.H<M>, ink: HexColor) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 40 100", "aria-hidden": "true" })
    .children(
      h.path.attrs({
        d: "M12 22L20 4l8 18z",
        fill: ink,
        stroke: Ink,
        "stroke-width": "3.5",
        "stroke-linejoin": "round"
      }),
      h.rect.attrs({
        x: "8",
        y: "22",
        width: "24",
        height: "72",
        rx: "5",
        fill: ink,
        stroke: Ink,
        "stroke-width": "3.5"
      }),
      h.path.attrs({ d: "M8 38h24 M8 78h24", stroke: Ink, "stroke-width": "3" }),
      h.rect.attrs({ x: "13", y: "44", width: "5", height: "28", rx: "2.5", fill: White, opacity: "0.45" })
    )

export const CrayonRow = <M>(
  h: Html.H<M>,
  options: {
    readonly label: string
    readonly choices: ReadonlyArray<CrayonChoice>
    readonly picked: string | null
    readonly missed: string | null
    readonly disabled: boolean
    readonly pick: (id: string) => M
  }
) =>
  h.div
    .class("flex flex-wrap items-end justify-center gap-[clamp(4px,1.6cqw,14px)] w-full px-1")
    .attrs({ role: "group", "aria-label": options.label })
    .children(
      options.choices.map((choice) =>
        h.button
          .key(choice.id)
          .class(
            "relative w-[clamp(34px,min(7cqw,11cqh),64px)] aspect-[40/100] p-0 border-0 bg-transparent transition-transform duration-150 motion-reduce:transition-none disabled:opacity-60",
            options.picked === choice.id ? "-translate-y-3 scale-110" : "active:scale-95",
            options.missed === choice.id && "motion-safe:animate-swirl"
          )
          .attrs({
            type: "button",
            "aria-label": choice.label,
            "aria-pressed": String(options.picked === choice.id),
            title: choice.label
          })
          .disabled(options.disabled)
          .on("click", options.pick(choice.id))
          .children(CrayonArt(h, choice.ink))
      )
    )
