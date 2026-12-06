import type { Html } from "@effect/ui/html"

export const blobShape = "rounded-[52%_48%_46%_54%/58%_56%_44%_42%]"

export const PaintBlob = <M>(
  h: Html.H<M>,
  options: {
    readonly id: string
    readonly color: string
    readonly label: string
    readonly caption: string
    readonly selected: boolean
    readonly hinted: boolean
    readonly message: M
  }
) =>
  h.button
    .key(options.id)
    .class(
      "group flex flex-col items-center gap-1 min-w-[64px] p-0.5 bg-transparent border-0 touch-none cursor-grab active:cursor-grabbing data-dragging:cursor-grabbing",
      options.hinted && "motion-safe:animate-bounce"
    )
    .attrs({ type: "button", "aria-label": options.label, "aria-pressed": String(options.selected) })
    .attr("data-drag-id", options.id)
    .on("click", options.message)
    .children(
      h.span
        .class(
          "relative block size-[68px] border-3 border-ink shadow-hard-3 transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-95 group-data-dragging:shadow-hard-6 motion-reduce:transition-none tall:size-[54px] compact:size-[50px]",
          blobShape,
          options.selected && "scale-110 shadow-picked",
          options.hinted && "outline-4 outline-offset-4 outline-sun"
        )
        .style({ background: options.color })
        .children(
          h.span.class("absolute top-[16%] left-[20%] w-[30%] h-[18%] rounded-full bg-white/55 -rotate-[25deg]")
        ),
      h.span
        .class("max-w-[86px] text-[0.78rem] leading-tight text-center text-muted text-balance tall:text-[0.7rem]")
        .children(options.caption)
    )

export const EmptyBlob = <M>(h: Html.H<M>, key: string) =>
  h.span
    .key(key)
    .class("flex flex-col items-center gap-1 min-w-[64px] p-0.5")
    .attr("aria-hidden", "true")
    .children(
      h.span.class(
        "block size-[68px] border-3 border-dashed border-ink/25 tall:size-[54px] compact:size-[50px]",
        blobShape
      ),
      h.span.class("h-[0.95rem]")
    )

export const BlobTray = <M>(h: Html.H<M>, label: string) =>
  h.div
    .class(
      "grid grid-cols-3 justify-items-center gap-x-2 gap-y-3 tall:flex tall:flex-wrap tall:justify-center tall:gap-x-1.5 tall:gap-y-1"
    )
    .attrs({ role: "group", "aria-label": label })
