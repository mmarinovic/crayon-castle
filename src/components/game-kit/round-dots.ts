import type { Html } from "@effect/ui/html"
import { Icon } from "../icon.ts"
import type { IconName } from "../icon.ts"

export type RoundDotsOptions = {
  readonly total: number
  readonly label: string
} & (
  | { readonly look: "checks" | "dots"; readonly done: number }
  | { readonly look: "icons"; readonly done: number; readonly icon: IconName }
  | {
      readonly look: "swatches"
      readonly shape: "jar" | "coin"
      readonly fills: ReadonlyArray<string>
      readonly current: number
    }
)

const dot = "border-2 border-ink rounded-full transition-colors duration-300 motion-reduce:transition-none"

const swatchShape = {
  jar: "grid place-items-center size-8 border-3 border-ink rounded-[8px_8px_14px_14px] compact:size-7",
  coin: "relative grid place-items-center size-8 overflow-hidden border-3 border-ink rounded-full compact:size-7"
} as const

const swatchCheck = {
  jar: "size-4",
  coin: "size-4 drop-shadow-[0_0_2px_white]"
} as const

const Dot = <M>(h: Html.H<M>, options: RoundDotsOptions, index: number) => {
  if (options.look === "swatches") {
    const swatch = options.fills[index]
    return h.span
      .key(`pip-${index}-${swatch === undefined ? "open" : "done"}`)
      .class(
        swatchShape[options.shape],
        swatch === undefined && (index === options.current ? "bg-sun scale-110" : "bg-snow"),
        swatch !== undefined && "motion-safe:animate-swirl"
      )
      .style(swatch === undefined ? {} : { background: swatch })
      .children(swatch !== undefined && Icon(h, "check", swatchCheck[options.shape]))
  }
  const won = index < options.done
  switch (options.look) {
    case "checks":
      return h.span
        .key(`round-${index}`)
        .class(
          dot,
          "grid place-items-center size-6 tall:size-5",
          won ? "bg-mint" : index === options.done ? "bg-butter" : "bg-snow"
        )
        .children(won ? Icon(h, "check", "size-4 tall:size-3.5") : null)
    case "dots":
      return h.span.key(`round-${index}`).class(dot, "size-4", won ? "bg-mint" : "bg-snow")
    case "icons":
      return h.span
        .key(`round-${index}`)
        .class(dot, "grid place-items-center size-8 compact:size-7", won ? "bg-sun" : "bg-snow")
        .children(Icon(h, options.icon, won ? "size-5" : "size-5 opacity-30"))
  }
}

const rowFrame = {
  checks: "flex items-center justify-center gap-1.5",
  dots: "flex flex-wrap items-center justify-center gap-1.5",
  icons: "flex items-center gap-1",
  swatches: "flex items-center gap-1.5"
} as const

export const RoundDots = <M>(h: Html.H<M>, options: RoundDotsOptions) =>
  h.div
    .class(rowFrame[options.look])
    .attrs({ role: "img", "aria-label": options.label })
    .children(Array.from({ length: options.total }, (_, index) => Dot(h, options, index)))
