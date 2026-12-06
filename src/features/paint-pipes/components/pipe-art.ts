import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { PipeTrims } from "../../../constants/paint-pipes.ts"
import type { PipeKind } from "../../../engine/paint-pipes.ts"

const PipePaths: Readonly<Record<PipeKind, string>> = {
  straight: "M0 50H100",
  bend: "M50 0A50 50 0 0 0 100 50"
}

export const PipeArt = <M>(h: Html.H<M>, options: { readonly kind: PipeKind; readonly paint: string | null }) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(
      h.path.attrs({ d: PipePaths[options.kind], fill: "none", stroke: Ink, "stroke-width": "34" }),
      h.path.attrs({
        d: PipePaths[options.kind],
        fill: "none",
        stroke: options.paint ?? PipeTrims.empty,
        "stroke-width": "24"
      }),
      options.paint === null &&
        h.path.attrs({
          d: PipePaths[options.kind],
          fill: "none",
          stroke: PipeTrims.tile,
          "stroke-width": "5",
          "stroke-dasharray": "8 10",
          "stroke-linecap": "round"
        })
    )

export const PaintTapArt = <M>(h: Html.H<M>, paint: string) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(
      h.rect.attrs({ x: "44", y: "37", width: "58", height: "26", fill: paint, stroke: Ink, "stroke-width": "5" }),
      h.rect.attrs({
        x: "4",
        y: "16",
        width: "52",
        height: "76",
        rx: "12",
        fill: PipeTrims.metal,
        stroke: Ink,
        "stroke-width": "5"
      }),
      h.rect.attrs({
        x: "13",
        y: "40",
        width: "34",
        height: "44",
        rx: "6",
        fill: paint,
        stroke: Ink,
        "stroke-width": "4"
      }),
      h.circle.attrs({ cx: "30", cy: "10", r: "9", fill: paint, stroke: Ink, "stroke-width": "4" })
    )

const BucketShapes = {
  side: {
    inlet: "M0 38h30v24H0z",
    body: "M28 30h64l-8 62H36z",
    full: "M30 44h60l-6 46H36z",
    low: "M34 76h52l-2 14H36z",
    handle: "M28 30c10-22 54-22 64 0"
  },
  top: {
    inlet: "M38 0h24v40H38z",
    body: "M14 36h72l-9 58H23z",
    full: "M17 50h66l-7 42H24z",
    low: "M21 78h58l-2 14H24z",
    handle: "M14 36c4-12 14-18 22-20M86 36c-4-12-14-18-22-20"
  }
} as const

export const BucketArt = <M>(h: Html.H<M>, paint: string, full: boolean, from: keyof typeof BucketShapes) => {
  const shape = BucketShapes[from]
  const inlet = h.path.attrs({
    d: shape.inlet,
    fill: full ? paint : PipeTrims.empty,
    stroke: Ink,
    "stroke-width": "5",
    "stroke-linejoin": "round"
  })
  const bucket = [
    h.path.attrs({
      d: shape.body,
      fill: PipeTrims.bucket,
      stroke: Ink,
      "stroke-width": "5",
      "stroke-linejoin": "round"
    }),
    h.path.attrs({
      d: full ? shape.full : shape.low,
      fill: paint,
      stroke: Ink,
      "stroke-width": "4",
      "stroke-linejoin": "round"
    }),
    h.path.attrs({ d: shape.handle, fill: "none", stroke: Ink, "stroke-width": "5" })
  ]
  return h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(...(from === "side" ? [inlet, ...bucket] : [...bucket, inlet]))
}
