import type { Html } from "@effect/ui/html"
import { QuiltCloth } from "../../../constants/neighbor-quilt.ts"
import { spoolInk, spoolShade } from "./quilt-board.ts"
import { Ink } from "../../../constants/brand.ts"
import { ui } from "../../../styles/ui.ts"

export interface SpoolTrayOptions<M> {
  readonly spools: number
  readonly selected: number
  readonly hinted: number | null
  readonly onPick: (spool: number) => M
  readonly label: string
  readonly spoolName: (spool: number) => string
}

const Spool = <M>(h: Html.H<M>, spool: number, size: string) =>
  h.svg
    .attrs({ viewBox: "0 0 48 56", "aria-hidden": "true" })
    .class(size)
    .children(
      h.rect.attrs({
        x: "11",
        y: "9",
        width: "26",
        height: "38",
        rx: "4",
        fill: spoolInk(spool),
        stroke: Ink,
        "stroke-width": "3"
      }),
      h.path.attrs({
        d: "M12 17h24 M12 24h24 M12 31h24 M12 38h24",
        stroke: spoolShade(spool),
        "stroke-width": "2",
        "stroke-linecap": "round",
        opacity: "0.55"
      }),
      h.path.attrs({
        d: "M15 13l20 6",
        stroke: "rgba(255,255,255,0.55)",
        "stroke-width": "2.5",
        "stroke-linecap": "round"
      }),
      h.rect.attrs({
        x: "4",
        y: "3",
        width: "40",
        height: "9",
        rx: "4.5",
        fill: QuiltCloth.spoolWood,
        stroke: Ink,
        "stroke-width": "3"
      }),
      h.rect.attrs({
        x: "4",
        y: "44",
        width: "40",
        height: "9",
        rx: "4.5",
        fill: QuiltCloth.spoolWood,
        stroke: Ink,
        "stroke-width": "3"
      })
    )

export const SpoolTray = <M>(h: Html.H<M>, options: SpoolTrayOptions<M>) =>
  h.div
    .class(
      `self-center order-first grid content-center justify-center gap-2 p-2 ${ui.tray} tall:order-none tall:self-auto tall:flex tall:flex-wrap tall:items-center tall:gap-[clamp(8px,2.4vw,20px)] tall:px-3 tall:py-2 compact:py-1.5 compact:px-2`,
      options.spools > 3 ? "grid-cols-2" : "grid-cols-1"
    )
    .attrs({ role: "group", "aria-label": options.label })
    .children(
      Array.from({ length: options.spools }, (_, spool) => {
        const selected = spool === options.selected
        return h.button
          .key(`spool-${spool}`)
          .class(
            "relative grid place-items-center w-[78px] h-[84px] rounded-3xl border-3 transition-[transform,background-color] duration-150 active:scale-90 motion-reduce:transition-none compact:w-[66px] compact:h-[72px]",
            selected ? "bg-sun border-ink shadow-hard-3 -translate-y-1.5" : "bg-transparent border-transparent",
            options.hinted === spool && "outline-4 outline-offset-2 outline-sun motion-safe:animate-bounce"
          )
          .attrs({ type: "button", "aria-pressed": String(selected), "aria-label": options.spoolName(spool) })
          .on("click", options.onPick(spool))
          .children(Spool(h, spool, "h-[90%] w-auto drop-shadow-[2px_2px_0_var(--color-ink)]"))
      })
    )
