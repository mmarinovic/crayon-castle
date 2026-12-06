import type { Html } from "@effect/ui/html"
import { inkOf } from "./loom-board.ts"
import { animate } from "../../../components/game-kit/motion.ts"
import { Ink } from "../../../constants/brand.ts"
import { ui } from "../../../styles/ui.ts"

export interface ThreadTrayOptions<M> {
  readonly palette: ReadonlyArray<string>
  readonly hint: string | null
  readonly nope: string | null
  readonly nopes: number
  readonly onPick: (color: string) => M
  readonly label: string
  readonly colorName: (color: string) => string
}

const YarnBall = <M>(h: Html.H<M>, color: string, size: string) =>
  h.svg
    .attrs({ viewBox: "0 0 48 48", "aria-hidden": "true" })
    .class(size)
    .children(
      h.circle.attrs({ cx: "24", cy: "24", r: "20", fill: inkOf(color), stroke: Ink, "stroke-width": "3" }),
      h.path.attrs({
        d: "M9 17c8 2 22 1 30-6 M6 26c10 1 26-2 35-12 M10 36c10-2 24-9 31-20 M20 43c4-8 14-18 22-21",
        fill: "none",
        stroke: "rgba(255,255,255,0.5)",
        "stroke-width": "2.4",
        "stroke-linecap": "round"
      }),
      h.path.attrs({
        d: "M38 37c4 2 6 5 6 8",
        fill: "none",
        stroke: inkOf(color),
        "stroke-width": "3.5",
        "stroke-linecap": "round"
      })
    )

export const ThreadTray = <M>(h: Html.H<M>, options: ThreadTrayOptions<M>) =>
  h.div
    .class(
      `self-center order-first grid content-center justify-center gap-2 p-2 ${ui.tray} tall:order-none tall:self-auto tall:flex tall:flex-wrap tall:items-center tall:gap-[clamp(8px,2vw,18px)] tall:px-3 tall:py-2 compact:py-1.5 compact:px-2`,
      options.palette.length > 3 ? "grid-cols-2" : "grid-cols-1"
    )
    .attrs({ role: "group", "aria-label": options.label })
    .children(
      options.palette.map((color) => {
        const hinted = options.hint === color
        const shaken = options.nope === color && options.nopes > 0
        const button = h.button
          .key(`thread-${color}-${shaken ? options.nopes : 0}`)
          .class(
            "relative grid place-items-center size-[76px] rounded-full transition-transform duration-120 hover:-translate-y-1 active:scale-90 motion-reduce:transition-none compact:size-16",
            hinted && "bg-sun/60 outline-4 outline-offset-2 outline-sun motion-safe:animate-bounce"
          )
          .attrs({ type: "button", "aria-label": options.colorName(color) })
          .on("click", options.onPick(color))
        return (shaken ? button.onMount(animate("nope")) : button).children(
          YarnBall(h, color, "size-full drop-shadow-[3px_3px_0_var(--color-ink)]")
        )
      })
    )
