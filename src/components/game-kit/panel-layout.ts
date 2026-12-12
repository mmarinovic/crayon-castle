import { Mount } from "@effect/ui"
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { ui } from "../../styles/ui.ts"
import { TrayTab } from "../tray-toggle.ts"
import { TrackDrops } from "../../board/gestures/wheel-drag.ts"
import type { DropReport } from "../../board/gestures/wheel-drag.ts"

export interface PanelLayoutOptions<M, Head, Stage, Side> {
  readonly header: Head
  readonly stage: Stage
  readonly side: Side
  readonly aspect?: number
  readonly onDrop?: (report: DropReport) => M
}

const frame =
  "fixed inset-x-0 top-0 bottom-(--bar-space) mx-auto max-w-[calc((100dvh-var(--bar-space)-105px)*var(--board-aspect,9)+min(340px,34vw)+56px)] tall:max-w-none grid [grid-template-areas:'head_head'_'stage_side'] grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_minmax(0,1fr)] gap-x-5 gap-y-3 pt-[calc(env(safe-area-inset-top,0px)+10px)] pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pl-(--gutter-left) pr-(--gutter-right) bg-bg overscroll-none select-none [-webkit-touch-callout:none] tall:[grid-template-areas:'head'_'stage'_'side'] tall:grid-cols-[minmax(0,1fr)] tall:grid-rows-[auto_minmax(0,1fr)_auto] tall:gap-y-2"

export const PanelLayout = <
  M,
  Head extends View.Children<M>,
  Stage extends View.Children<M>,
  Side extends View.Children<M>
>(
  h: Html.H<M>,
  options: PanelLayoutOptions<M, Head, Stage, Side>
) => {
  const section = h.section
    .attr("data-playing", "")
    .class(frame)
    .style({ "--board-aspect": options.aspect === undefined ? undefined : String(options.aspect) })
  return (
    options.onDrop === undefined ? section : section.onMount(TrackDrops().pipe(Mount.map(options.onDrop)))
  ).children(
    h.div
      .class("[grid-area:head] flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0 compact:gap-x-2")
      .children(options.header),
    h.div
      .class("[grid-area:stage] relative min-h-0 min-w-0 grid place-items-center @container-size")
      .children(options.stage),
    h.div
      .class(
        `[grid-area:side] self-center flex flex-col gap-3 w-[min(340px,34vw)] p-3 ${ui.panel} tall:self-stretch tall:w-auto tall:gap-2 tall:p-2 tall:rounded-3xl tall:folded:hidden`
      )
      .children(options.side),
    TrayTab(h, "[grid-area:side]")
  )
}
