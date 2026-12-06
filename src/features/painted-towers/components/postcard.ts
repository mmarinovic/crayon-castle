import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import { BlockColors } from "../../../constants/painted-towers.ts"
import type { ViewGrid } from "../../../engine/painted-towers.ts"
import { ui } from "../../../styles/ui.ts"

export const Postcard = <M>(
  h: Html.H<M>,
  options: {
    readonly key: string
    readonly grid: ViewGrid
    readonly icon: IconName
    readonly tone: string
    readonly label: string
    readonly matched: boolean
    readonly matchedLabel: string
    readonly wrong: ReadonlyArray<{ readonly row: number; readonly col: number }>
    readonly shake: boolean
    readonly caption?: string
  }
) => {
  const columns = options.grid[0]?.length ?? 1
  return h.figure
    .key(options.key)
    .class(
      `relative m-0 flex flex-col items-center gap-1.5 p-2 pt-1.5 ${ui.strip} transition-colors duration-300 motion-reduce:transition-none tall:p-1.5 tall:pt-1 tall:gap-1 tall:rounded-2xl`,
      options.matched && "bg-meadow outline-4 outline-mint",
      options.shake && "motion-safe:animate-swirl"
    )
    .attrs({ role: "img", "aria-label": options.matched ? `${options.label}. ${options.matchedLabel}` : options.label })
    .children(
      h.span
        .class(
          "grid place-items-center size-9 border-3 border-ink rounded-full tall:size-7 tall:border-2",
          options.tone
        )
        .children(Icon(h, options.icon, "size-5 tall:size-4")),
      h.div
        .class("grid gap-[3px] p-[3px] rounded-lg bg-snow")
        .style({ gridTemplateColumns: `repeat(${columns}, var(--card-cell))` })
        .children(
          options.grid.flatMap((row, y) =>
            row.map((cell, x) =>
              h.span
                .key(`${y}-${x}`)
                .class(
                  "block size-(--card-cell) rounded-[5px]",
                  cell === null ? "border-2 border-dashed border-ink/20" : "border-[2.5px] border-ink",
                  options.wrong.some((spot) => spot.row === y && spot.col === x) &&
                    "outline-3 outline-sun outline-offset-1 motion-safe:animate-pulse"
                )
                .style(cell === null ? {} : { background: BlockColors[cell] })
            )
          )
        ),
      options.caption === undefined
        ? null
        : h.figcaption
            .class(
              "max-w-[calc(var(--card-cell)*3)] font-display text-[0.9rem] leading-tight text-center text-balance tall:text-[0.78rem]"
            )
            .attr("aria-hidden", "true")
            .children(options.caption),
      options.matched
        ? h.span
            .class(
              "absolute -top-3 -right-3 grid place-items-center size-9 border-3 border-ink rounded-full bg-mint shadow-hard-2 motion-safe:animate-swirl tall:size-7 tall:-top-2 tall:-right-2"
            )
            .attr("aria-hidden", "true")
            .children(Icon(h, "check", "size-5 tall:size-4"))
        : null
    )
}
