import type { Html } from "@effect/ui/html"
import { Icon } from "../icon.ts"
import type { IconName } from "../icon.ts"
import { ui } from "../../styles/ui.ts"

export const pickFrame =
  "flex flex-col items-center gap-6 min-h-[calc(100dvh-var(--bar-height))] max-w-[1100px] mx-auto pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-10 pl-(--gutter-left) pr-(--gutter-right) text-center narrow:gap-4 [&>:first-child]:self-stretch [&>:first-child]:text-left [&>.grid]:self-stretch [&>:first-child]:mb-auto [&>:last-child]:mb-auto"

const playFrame =
  "fixed inset-x-0 top-0 bottom-(--bar-space) grid [grid-template-areas:'head_head'_'stage_rail'] grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 pt-[calc(env(safe-area-inset-top,0px)+10px)] pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pl-(--gutter-left) pr-(--gutter-right) bg-bg tall:[grid-template-areas:'head'_'stage'_'rail'] tall:grid-cols-[minmax(0,1fr)] tall:grid-rows-[auto_minmax(0,1fr)_auto] compact:gap-y-2.5 tall:gap-y-2 tall:pt-[calc(env(safe-area-inset-top,0px)+8px)] tall:pb-[calc(env(safe-area-inset-bottom,0px)+8px)] tall:pl-[max(10px,env(safe-area-inset-left,0px))] tall:pr-[max(10px,env(safe-area-inset-right,0px))]"

export const RailLayout = <M>(h: Html.H<M>) => h.main.attr("data-playing", "").class(playFrame)

export const stageArea = "[grid-area:stage] relative min-h-0 min-w-0"

const railFrame = `[grid-area:rail] self-center flex flex-col items-center gap-2 p-2 ${ui.tray} tall:flex-row tall:self-stretch tall:justify-around tall:gap-1 tall:p-1 tall:rounded-3xl`

const railItem =
  "flex flex-col items-center justify-center gap-0.5 w-[76px] min-h-[64px] py-1.5 px-1 rounded-2xl text-center transition-transform duration-120 active:scale-95 motion-reduce:transition-none disabled:opacity-40 compact:w-[68px] compact:min-h-14 tall:py-1"

export const PlayRail = <M>(h: Html.H<M>) => h.nav.class(railFrame)

export interface RailButtonOptions<M> {
  readonly icon: IconName
  readonly label: string
  readonly message: M
  readonly pressed?: boolean
  readonly glow?: boolean
  readonly disabled?: boolean
}

export const RailButton = <M>(h: Html.H<M>, options: RailButtonOptions<M>) =>
  h.button
    .class(railItem, options.pressed === true && "bg-sun", options.glow === true && "bg-sun motion-safe:animate-nudge")
    .attrs({ type: "button", "aria-label": options.label })
    .attr("aria-pressed", options.pressed === undefined ? undefined : String(options.pressed))
    .disabled(options.disabled === true)
    .on("click", options.message)
    .children(
      Icon(h, options.icon, "flex-none size-[28px] tall:size-6"),
      h.span.class("text-[0.78rem] leading-[1.1] tall:text-[0.72rem]").children(options.label)
    )

export const RailDivider = <M>(h: Html.H<M>) =>
  h.span.class("w-10 h-[3px] rounded-[3px] bg-line tall:w-[3px] tall:h-10 tall:self-center")
