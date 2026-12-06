import type { Html } from "@effect/ui/html"
import { SunsetColorIds, SunsetInks } from "../../../constants/sunset-sky.ts"
import { PaintDragIds } from "../sunset-sky-message.ts"

export const PaintPots = <M>(
  h: Html.H<M>,
  options: {
    readonly label: string
    readonly picked: string | null
    readonly disabled: boolean
    readonly name: (color: (typeof SunsetColorIds)[number]) => string
    readonly pick: (color: string) => M
  }
) =>
  h.div
    .class("flex flex-wrap items-center justify-center gap-[clamp(6px,1.4cqw,12px)] w-full px-1")
    .attrs({ role: "group", "aria-label": options.label })
    .children(
      SunsetColorIds.map((color, index) =>
        h.button
          .key(color)
          .class(
            "size-[clamp(38px,min(7cqw,10cqh),58px)] p-0 border-3 border-ink rounded-full shadow-hard-2 touch-none cursor-grab transition-transform duration-150 motion-reduce:transition-none disabled:opacity-50 data-dragging:shadow-hard-5",
            options.picked === color ? "-translate-y-2 scale-110 shadow-picked" : "active:scale-95"
          )
          .style({ background: SunsetInks[color] })
          .attrs({
            type: "button",
            "aria-label": options.name(color),
            "aria-pressed": String(options.picked === color),
            title: options.name(color)
          })
          .attr("data-drag-id", options.disabled ? undefined : PaintDragIds.id(index))
          .disabled(options.disabled)
          .on("click", options.pick(color))
      )
    )
