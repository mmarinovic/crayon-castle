import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { CopyDrawings } from "../../../constants/copy-the-colors.ts"
import type { CopyPicture } from "../../../constants/copy-the-colors.ts"

export interface CopyArtOptions<M> {
  readonly picture: CopyPicture
  readonly ink: (area: string) => string
  readonly open: (area: string) => boolean
  readonly missed: string | null
  readonly oops: number
  readonly tap: ((area: string) => M) | null
  readonly label: (area: string) => string
}

const outline = { stroke: Ink, "stroke-width": "3", "stroke-linejoin": "round", "stroke-linecap": "round" } as const

export const CopyArt = <M>(h: Html.H<M>, options: CopyArtOptions<M>) => {
  const drawing = CopyDrawings[options.picture]
  const trims = (over: boolean) =>
    drawing.trims
      .filter((trim) => trim.over === over)
      .map((trim, index) =>
        h.path.key(`trim-${over ? "over" : "under"}-${index}`).attrs({
          d: trim.d,
          fill: trim.fill,
          ...outline,
          "pointer-events": "none"
        })
      )
  return h.svg
    .class("block size-full overflow-visible")
    .attrs({ viewBox: "0 0 200 160", "aria-hidden": options.tap === null ? "true" : undefined })
    .children(
      trims(false),
      drawing.draw.map((id) => {
        const area = drawing.areas.find((candidate) => candidate.id === id)
        const open = options.open(id)
        const group = h.g
          .key(`${id}-${options.missed === id ? options.oops : 0}`)
          .class(
            "[transform-box:fill-box] origin-center",
            options.tap !== null && open && "cursor-pointer",
            options.missed === id && "motion-safe:animate-swirl"
          )
        const live =
          options.tap === null || !open
            ? group
            : group.attrs({ role: "button", "aria-label": options.label(id) }).on("click", options.tap(id))
        return live.children(
          area !== undefined &&
            h.path.class("transition-[fill] duration-300 motion-reduce:transition-none").attrs({
              d: area.d,
              fill: options.ink(id),
              ...outline,
              "stroke-dasharray": options.tap !== null && open ? "6 5" : "none"
            })
        )
      }),
      trims(true)
    )
}
