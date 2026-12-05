import type { Html } from "@effect/ui/html"
import type { PaperSize, Sheet, SheetItem } from "../../../engine/coloring-book.ts"

const percent = (value: number, of: number) => `${(value / of) * 100}%`

const cqw = (value: number, paper: PaperSize) => `${(value / paper.width) * 100}cqw`

const Item = <M>(h: Html.H<M>, item: SheetItem, paper: PaperSize, index: number) => {
  const place = {
    left: percent(item.x, paper.width),
    top: percent(item.y, paper.height),
    width: percent(item.width, paper.width)
  }
  switch (item.kind) {
    case "box":
      return h.div
        .key(`box-${index}`)
        .class("absolute box-border")
        .style({
          ...place,
          height: percent(item.height, paper.height),
          background: item.fill,
          border: `${cqw(item.strokeWidth, paper)} solid ${item.stroke}`,
          borderRadius: cqw(item.radius, paper)
        })
    case "image":
      return h.img
        .key(`image-${index}`)
        .class("absolute object-contain")
        .style({ ...place, height: percent(item.height, paper.height) })
        .attrs({ src: item.src, alt: "", decoding: "async" })
    case "text":
      return h.div
        .key(`text-${index}`)
        .class(
          "absolute flex items-center justify-center whitespace-nowrap overflow-hidden leading-none font-extrabold",
          item.font === "display" ? "font-display" : "font-body"
        )
        .style({
          ...place,
          height: percent(item.height, paper.height),
          color: item.color,
          fontSize: cqw(item.size, paper)
        })
        .children(item.text)
    case "rule":
      return h.div
        .key(`rule-${index}`)
        .class("absolute")
        .style({ ...place, height: percent(item.thickness, paper.height), background: item.color })
  }
}

export const SheetView = <M>(h: Html.H<M>, sheet: Sheet, paper: PaperSize, extra = "") =>
  h.div
    .class("@container relative w-full overflow-hidden bg-white", extra)
    .style({ aspectRatio: `${paper.width} / ${paper.height}` })
    .attr("aria-hidden", "true")
    .children(sheet.items.map((item, index) => Item(h, item, paper, index)))
