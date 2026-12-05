import type { Html } from "@effect/ui/html"
import { HuntDecor } from "../../constants/color-hunt.ts"
import type { HuntPaint, HuntShape } from "../../constants/color-hunt.ts"
import { starPolygon } from "../../engine/geometry.ts"
import type { HexColor } from "../../domain/coloring.ts"

const ink = HuntDecor.ink

const outline = { stroke: ink, "stroke-width": "4", "stroke-linejoin": "round", "stroke-linecap": "round" } as const

const Part = <M>(h: Html.H<M>, d: string, fill: HexColor) => h.path.attrs({ d, fill, ...outline })

const Line = <M>(h: Html.H<M>, d: string, stroke: HexColor, width = 4) =>
  h.path.attrs({ d, fill: "none", stroke, "stroke-width": String(width), "stroke-linecap": "round" })

const Dot = <M>(h: Html.H<M>, cx: number, cy: number, r: number, fill: HexColor, stroked = false) =>
  h.circle.attrs({
    cx: String(cx),
    cy: String(cy),
    r: String(r),
    fill,
    ...outline,
    stroke: stroked ? ink : "none"
  })

const Oval = <M>(h: Html.H<M>, cx: number, cy: number, rx: number, ry: number, fill: HexColor, stroked = true) =>
  h.ellipse.attrs({
    cx: String(cx),
    cy: String(cy),
    rx: String(rx),
    ry: String(ry),
    fill,
    ...outline,
    stroke: stroked ? ink : "none"
  })

const Shine = <M>(h: Html.H<M>, cx: number, cy: number, rx: number, ry: number, paint: HuntPaint) =>
  h.ellipse.attrs({
    cx: String(cx),
    cy: String(cy),
    rx: String(rx),
    ry: String(ry),
    fill: paint.shine,
    opacity: "0.85",
    transform: `rotate(-30 ${cx} ${cy})`
  })

const starPoints = (outer: number, inner: number, cy: number): string =>
  starPolygon({ x: 0, y: cy }, outer, inner)
    .map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`)
    .join(" ")

const petals = [0, 72, 144, 216, 288].map((angle) => {
  const radians = (angle * Math.PI) / 180 - Math.PI / 2
  return { x: Math.cos(radians) * 21, y: Math.sin(radians) * 21 - 8 }
})

export const ShapeArt = <M>(h: Html.H<M>, kind: HuntShape, paint: HuntPaint) => {
  const { fill, shade } = paint
  switch (kind) {
    case "ball":
      return [
        Dot(h, 0, 0, 40, fill, true),
        Line(h, "M-38 -8 C-18 10 18 10 38 -8", shade, 6),
        Line(h, "M-6 -39 C6 -14 6 14 -6 39", shade, 5),
        Shine(h, -16, -18, 10, 6, paint)
      ]
    case "balloon":
      return [
        Line(h, "M0 30 C-8 38 8 44 0 50", ink, 3),
        Part(h, "M-7 34 L7 34 L0 24 Z", shade),
        Oval(h, 0, -8, 31, 37, fill),
        Shine(h, -13, -22, 6, 11, paint)
      ]
    case "block":
      return [
        h.rect.attrs({ x: "-36", y: "-36", width: "72", height: "72", rx: "10", fill, ...outline }),
        h.rect.attrs({
          x: "-23",
          y: "-23",
          width: "46",
          height: "46",
          rx: "7",
          fill: paint.shine,
          stroke: shade,
          "stroke-width": "4"
        }),
        h.polygon.attrs({ points: starPoints(15, 7, 1), fill: shade })
      ]
    case "book":
      return [
        h.rect.attrs({ x: "-32", y: "-40", width: "66", height: "80", rx: "6", fill, ...outline }),
        h.rect.attrs({ x: "-32", y: "-40", width: "15", height: "80", rx: "5", fill: shade, ...outline }),
        h.rect.attrs({ x: "-7", y: "-24", width: "32", height: "16", rx: "4", fill: paint.shine }),
        Line(h, "M-4 10 H24 M-4 20 H16", shade, 4)
      ]
    case "car":
      return [
        Part(
          h,
          "M-46 12 L-46 -2 Q-44 -12 -32 -12 L-22 -12 L-12 -30 L18 -30 L30 -12 L38 -12 Q47 -10 47 0 L47 12 Z",
          fill
        ),
        Part(h, "M-8 -24 L14 -24 L22 -13 L-14 -13 Z", paint.shine),
        Dot(h, -24, 13, 11, ink),
        Dot(h, 26, 13, 11, ink),
        Dot(h, -24, 13, 4, paint.shine),
        Dot(h, 26, 13, 4, paint.shine),
        Dot(h, 41, -3, 3.5, paint.shine)
      ]
    case "star":
      return [h.polygon.attrs({ points: starPoints(46, 21, 4), fill, ...outline }), Shine(h, -10, -8, 5, 9, paint)]
    case "flower":
      return [
        Line(h, "M0 6 C3 22 -3 36 0 48", shade, 6),
        ...petals.map((petal) => Dot(h, petal.x, petal.y, 16, fill, true)),
        Dot(h, 0, -8, 12, shade, true),
        Dot(h, -3, -11, 3.5, paint.shine)
      ]
    case "kite":
      return [
        Line(h, "M0 32 C-14 40 12 44 -4 54", ink, 3),
        h.polygon.attrs({ points: "0,-46 32,-8 0,32 -32,-8", fill, ...outline }),
        h.polygon.attrs({ points: "0,-42 28,-8 0,-8", fill: paint.shine, opacity: "0.7" }),
        Line(h, "M0 -44 V30 M-30 -8 H30", shade, 3),
        Part(h, "M-10 40 L-2 44 L-10 48 Z", shade)
      ]
    case "cup":
      return [
        Line(h, "M26 -14 C48 -14 48 18 26 18", ink, 14),
        Line(h, "M26 -14 C48 -14 48 18 26 18", fill, 6),
        Part(h, "M-32 -30 L32 -30 L27 30 Q25 38 17 38 L-17 38 Q-25 38 -27 30 Z", fill),
        Oval(h, 0, -30, 32, 8, shade),
        h.rect.attrs({ x: "-20", y: "-16", width: "7", height: "38", rx: "3.5", fill: paint.shine })
      ]
    case "hat":
      return [
        Oval(h, 0, 16, 48, 15, fill),
        Part(h, "M-27 16 C-27 -32 27 -32 27 16 Z", fill),
        Part(h, "M-26 2 C-10 7 10 7 26 2 L27 13 C10 18 -10 18 -27 13 Z", shade),
        Shine(h, -11, -12, 6, 9, paint)
      ]
    case "umbrella":
      return [
        Line(h, "M0 -4 L0 34 C0 46 -15 46 -15 35", ink, 5),
        Part(
          h,
          "M-46 0 C-44 -30 -20 -42 0 -42 C20 -42 44 -30 46 0 C38 -8 30 -8 23 0 C16 -8 7 -8 0 0 C-7 -8 -16 -8 -23 0 C-30 -8 -38 -8 -46 0 Z",
          fill
        ),
        Line(h, "M0 -40 C-10 -28 -15 -12 -23 -2 M0 -40 C10 -28 15 -12 23 -2 M0 -40 V-2", shade, 3),
        Dot(h, 0, -45, 4, ink)
      ]
    case "bucket":
      return [
        Line(h, "M-30 -24 C-30 -58 30 -58 30 -24", ink, 4),
        Part(h, "M-33 -24 L33 -24 L26 40 L-26 40 Z", fill),
        h.rect.attrs({ x: "-38", y: "-32", width: "76", height: "13", rx: "6", fill: shade, ...outline }),
        Line(h, "M-29 8 L29 8", paint.shine, 6)
      ]
    case "fish":
      return [
        Part(h, "M20 0 L47 -22 L45 22 Z", shade),
        Part(h, "M-10 -22 Q2 -40 16 -20", shade),
        Oval(h, -6, 0, 34, 25, fill),
        Line(h, "M-2 -11 Q6 0 -2 11 M9 -13 Q17 0 9 13", shade, 3),
        Dot(h, -24, -7, 6.5, HuntDecor.eye, true),
        Dot(h, -25, -7, 3, ink),
        Line(h, "M-38 6 Q-34 10 -30 8", ink, 3)
      ]
    case "shell":
      return [
        Part(h, "M-12 30 L12 30 L7 44 L-7 44 Z", shade),
        Part(h, "M0 36 L-42 -4 C-42 -34 -18 -44 0 -44 C18 -44 42 -34 42 -4 Z", fill),
        Line(h, "M0 34 L-26 -34 M0 34 L-9 -42 M0 34 L9 -42 M0 34 L26 -34", shade, 3.5)
      ]
    case "boat":
      return [
        Line(h, "M2 -46 V16", ink, 4),
        Part(h, "M7 -42 L40 8 L7 8 Z", fill),
        Part(h, "M-3 -30 L-30 8 L-3 8 Z", paint.shine),
        Part(h, "M-46 14 L46 14 L33 40 L-33 40 Z", fill),
        Line(h, "M-34 26 H34", shade, 4)
      ]
    case "apple":
      return [
        Part(h, "M0 -22 C18 -38 44 -26 40 4 C38 30 18 44 0 36 C-18 44 -38 30 -40 4 C-44 -26 -18 -38 0 -22 Z", fill),
        Line(h, "M0 -22 C0 -32 4 -40 9 -45", ink, 5),
        Part(h, "M6 -34 C14 -48 30 -46 33 -40 C24 -32 14 -30 6 -34 Z", shade),
        Shine(h, -19, -10, 6, 11, paint)
      ]
    case "butterfly":
      return [
        Oval(h, -21, -15, 22, 20, fill),
        Oval(h, 21, -15, 22, 20, fill),
        Oval(h, -16, 19, 16, 15, fill),
        Oval(h, 16, 19, 16, 15, fill),
        Dot(h, -24, -17, 7, paint.shine),
        Dot(h, 24, -17, 7, paint.shine),
        Dot(h, -16, 20, 5, shade),
        Dot(h, 16, 20, 5, shade),
        Line(h, "M-2 -28 C-6 -40 -12 -45 -17 -45 M2 -28 C6 -40 12 -45 17 -45", ink, 3),
        Oval(h, 0, 0, 6, 30, ink, false)
      ]
    case "sock":
      return [
        Part(h, "M-17 -40 L17 -40 L17 4 C17 13 23 17 31 19 C48 23 46 46 27 44 L-4 40 C-17 38 -21 28 -19 16 Z", fill),
        h.rect.attrs({ x: "-20", y: "-46", width: "40", height: "15", rx: "5", fill: shade, ...outline }),
        Line(h, "M-18 -16 L16 -16 M-18 -4 L16 -4", paint.shine, 5),
        Part(h, "M30 21 C44 26 42 42 28 42 C30 34 32 28 30 21 Z", shade)
      ]
    case "teapot":
      return [
        Part(h, "M24 2 L45 -18 L50 -13 L33 18 Z", fill),
        Line(h, "M-30 -12 C-53 -12 -53 20 -30 20", ink, 13),
        Line(h, "M-30 -12 C-53 -12 -53 20 -30 20", fill, 5),
        Oval(h, 0, 36, 19, 5, shade),
        Oval(h, 0, 6, 35, 29, fill),
        Part(h, "M-19 -18 C-15 -31 15 -31 19 -18 Z", shade),
        Dot(h, 0, -33, 5.5, shade, true),
        Shine(h, -15, -4, 6, 10, paint)
      ]
    case "cupcake":
      return [
        Part(h, "M-30 4 L30 4 L22 42 L-22 42 Z", shade),
        Line(h, "M-15 8 L-11 38 M0 8 V38 M15 8 L11 38", ink, 2.5),
        Part(h, "M-35 6 C-45 -6 -31 -20 -21 -16 C-21 -33 0 -40 6 -27 C14 -37 35 -27 29 -13 C43 -11 41 8 35 6 Z", fill),
        Dot(h, 2, -38, 7, shade, true),
        h.rect.attrs({ x: "-18", y: "-12", width: "8", height: "4", rx: "2", fill: paint.shine }),
        h.rect.attrs({ x: "8", y: "-6", width: "8", height: "4", rx: "2", fill: paint.shine }),
        h.rect.attrs({ x: "-4", y: "-20", width: "8", height: "4", rx: "2", fill: paint.shine })
      ]
    case "lollipop":
      return [
        h.rect.attrs({ x: "-4", y: "10", width: "8", height: "40", rx: "3", fill: HuntDecor.stick, ...outline }),
        Dot(h, 0, -14, 31, fill, true),
        Line(
          h,
          "M0 -14 C6 -14 6 -6 0 -6 C-10 -6 -10 -22 0 -22 C14 -22 14 2 0 2 C-20 2 -20 -30 0 -30 C20 -30 26 -14 22 -4",
          shade,
          4
        )
      ]
    case "bird":
      return [
        Part(h, "M-34 2 L-50 -12 L-47 12 Z", shade),
        Line(h, "M-8 28 L-10 40 M6 28 L6 40", ink, 3.5),
        Oval(h, -4, 6, 34, 26, fill),
        Part(h, "M35 -21 L51 -14 L35 -8 Z", shade),
        Dot(h, 22, -15, 17, fill, true),
        Part(h, "M-22 2 C-12 -16 10 -10 8 6 C0 17 -18 15 -22 2 Z", shade),
        Dot(h, 26, -18, 3.5, ink)
      ]
    case "heart":
      return [Part(h, "M0 40 C-62 0 -40 -52 0 -22 C40 -52 62 0 0 40 Z", fill), Shine(h, -22, -14, 6, 11, paint)]
    case "bowl":
      return [
        Oval(h, 0, 37, 17, 6, shade),
        Part(h, "M-46 -6 L46 -6 C44 22 24 38 0 38 C-24 38 -44 22 -46 -6 Z", fill),
        h.rect.attrs({ x: "-49", y: "-14", width: "98", height: "12", rx: "6", fill: shade, ...outline }),
        Line(h, "M-36 12 C-18 20 18 20 36 12", paint.shine, 5)
      ]
    case "crayon":
      return [
        h.g
          .attr("transform", "rotate(-32)")
          .children(
            Part(h, "M-14 -30 L0 -54 L14 -30 Z", shade),
            h.rect.attrs({ x: "-15", y: "-31", width: "30", height: "72", rx: "5", fill, ...outline }),
            h.rect.attrs({ x: "-15", y: "-14", width: "30", height: "28", fill: paint.shine, ...outline }),
            Line(h, "M-15 -22 H15 M-15 26 H15", shade, 4)
          )
      ]
  }
}
