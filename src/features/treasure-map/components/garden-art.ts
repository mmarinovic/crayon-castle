import type { Html } from "@effect/ui/html"
import { GardenColors as G, SymbolColors, ThingColors as T } from "../../../constants/treasure-map.ts"
import type { ThingKind } from "../../../engine/treasure-map.ts"
import { BrandPink, Ink } from "../../../constants/brand.ts"
import { White } from "../../../constants/basic-colors.ts"

const line = (width: number) => ({ stroke: Ink, "stroke-width": String(width), "stroke-linejoin": "round" })

const at = (x: number, y: number, scale = 1): string => `translate(${x} ${y}) scale(${scale})`

export const ThingPicture = <M>(h: Html.H<M>, kind: ThingKind, key: string, x: number, y: number, scale: number) => {
  const shapes = (() => {
    switch (kind) {
      case "tree":
        return [
          h.ellipse.attrs({ cx: "6", cy: "8", rx: "38", ry: "34", fill: Ink, opacity: "0.16" }),
          h.path.attrs({
            d: "M-30 -8a20 20 0 0 1 18-26a22 22 0 0 1 32 2a20 20 0 0 1 14 28a20 20 0 0 1-10 30a22 22 0 0 1-32 4a20 20 0 0 1-22-38z",
            fill: T.leaf,
            ...line(4)
          }),
          h.circle.attrs({ cx: "-10", cy: "-12", r: "10", fill: T.leafLight }),
          h.circle.attrs({ cx: "12", cy: "8", r: "8", fill: T.leafDark }),
          h.circle.attrs({ cx: "-14", cy: "14", r: "6", fill: T.leafDark }),
          h.circle.attrs({ cx: "14", cy: "-16", r: "4", fill: BrandPink, ...line(2) }),
          h.circle.attrs({ cx: "-22", cy: "2", r: "4", fill: BrandPink, ...line(2) })
        ]
      case "bench":
        return [
          h.rect.attrs({ x: "-34", y: "-12", width: "72", height: "34", rx: "6", fill: Ink, opacity: "0.14" }),
          h.rect.attrs({ x: "-38", y: "-18", width: "76", height: "13", rx: "5", fill: T.wood, ...line(4) }),
          h.rect.attrs({ x: "-38", y: "-1", width: "76", height: "13", rx: "5", fill: T.wood, ...line(4) }),
          h.rect.attrs({ x: "-38", y: "16", width: "76", height: "8", rx: "4", fill: T.woodDark, ...line(3) }),
          h.circle.attrs({ cx: "-28", cy: "-12", r: "2.5", fill: Ink }),
          h.circle.attrs({ cx: "28", cy: "-12", r: "2.5", fill: Ink }),
          h.circle.attrs({ cx: "-28", cy: "5", r: "2.5", fill: Ink }),
          h.circle.attrs({ cx: "28", cy: "5", r: "2.5", fill: Ink })
        ]
      case "rock":
        return [
          h.ellipse.attrs({ cx: "5", cy: "10", rx: "34", ry: "24", fill: Ink, opacity: "0.15" }),
          h.path.attrs({
            d: "M-32 8c-4-18 10-32 28-32c16 0 32 8 34 24c2 16-12 26-30 26c-18 0-30-6-32-18z",
            fill: T.stone,
            ...line(4)
          }),
          h.path.attrs({
            d: "M-14 -14c8-6 18-6 24 0",
            fill: "none",
            stroke: T.stoneLight,
            "stroke-width": "6",
            "stroke-linecap": "round"
          }),
          h.path.attrs({
            d: "M2 10l10 6",
            fill: "none",
            stroke: T.stoneDark,
            "stroke-width": "4",
            "stroke-linecap": "round"
          })
        ]
      case "tower":
        return [
          h.circle.attrs({ cx: "5", cy: "6", r: "38", fill: Ink, opacity: "0.15" }),
          h.circle.attrs({ cx: "0", cy: "0", r: "36", fill: T.stone, ...line(4) }),
          ...Array.from({ length: 8 }, (_, index) =>
            h.rect.attrs({
              x: "-6",
              y: "-40",
              width: "12",
              height: "10",
              rx: "2",
              fill: T.stoneLight,
              ...line(3),
              transform: `rotate(${index * 45})`
            })
          ),
          h.circle.attrs({ cx: "0", cy: "0", r: "22", fill: T.roof, ...line(4) }),
          h.path.attrs({
            d: "M0 -22V22 M-22 0H22 M-15 -15L15 15 M15 -15L-15 15",
            stroke: T.roofDark,
            "stroke-width": "3"
          }),
          h.circle.attrs({ cx: "0", cy: "0", r: "5", fill: G.gold, ...line(2.5) })
        ]
      case "flowers":
        return [
          h.ellipse.attrs({ cx: "0", cy: "2", rx: "40", ry: "30", fill: T.soil, ...line(4) }),
          ...[
            [-22, -10],
            [0, -16],
            [22, -8],
            [-12, 10],
            [12, 12],
            [-28, 10],
            [28, 10]
          ].map(([fx = 0, fy = 0], index) =>
            h.g.attr("transform", at(fx, fy)).children(
              [0, 72, 144, 216, 288].map((turn) =>
                h.ellipse.attrs({
                  cx: "0",
                  cy: "-5",
                  rx: "4",
                  ry: "6",
                  fill: T.petals[index % T.petals.length] ?? BrandPink,
                  stroke: Ink,
                  "stroke-width": "1.5",
                  transform: `rotate(${turn})`
                })
              ),
              h.circle.attrs({ cx: "0", cy: "0", r: "3", fill: G.gold, stroke: Ink, "stroke-width": "1.5" })
            )
          )
        ]
      case "fountain":
        return [
          h.circle.attrs({ cx: "0", cy: "0", r: "38", fill: T.stone, ...line(4) }),
          h.circle.attrs({ cx: "0", cy: "0", r: "28", fill: T.water, ...line(3) }),
          h.circle.attrs({ cx: "0", cy: "0", r: "18", fill: "none", stroke: T.waterLight, "stroke-width": "3" }),
          h.circle.attrs({ cx: "0", cy: "0", r: "9", fill: T.stoneLight, ...line(3) }),
          ...[0, 60, 120, 180, 240, 300].map((turn) =>
            h.circle.attrs({ cx: "0", cy: "-14", r: "2.5", fill: White, transform: `rotate(${turn})` })
          )
        ]
      case "pond":
        return [
          h.path.attrs({
            d: "M-38 0c0-22 18-32 40-30c22 2 38 14 36 32c-2 18-18 28-38 28c-22 0-38-10-38-30z",
            fill: T.water,
            ...line(4)
          }),
          h.path.attrs({
            d: "M-20 -12c8-6 20-6 28-2",
            fill: "none",
            stroke: T.waterLight,
            "stroke-width": "5",
            "stroke-linecap": "round"
          }),
          h.path.attrs({ d: "M10 10a11 11 0 1 0 0.1 0l0 10z", fill: T.lily, ...line(2.5) }),
          h.circle.attrs({ cx: "-16", cy: "12", r: "5", fill: BrandPink, stroke: Ink, "stroke-width": "2" })
        ]
      case "well":
        return [
          h.circle.attrs({ cx: "4", cy: "6", r: "34", fill: Ink, opacity: "0.15" }),
          h.circle.attrs({ cx: "0", cy: "0", r: "32", fill: T.stone, ...line(4) }),
          h.circle.attrs({ cx: "0", cy: "0", r: "20", fill: T.wellWater, ...line(3) }),
          h.circle.attrs({ cx: "-6", cy: "-6", r: "5", fill: T.waterLight, opacity: "0.7" }),
          h.rect.attrs({ x: "-40", y: "-5", width: "80", height: "10", rx: "4", fill: T.wood, ...line(3) }),
          h.circle.attrs({ cx: "0", cy: "0", r: "6", fill: T.woodDark, ...line(2.5) })
        ]
      case "hedge":
        return [
          h.rect.attrs({ x: "-40", y: "-18", width: "84", height: "42", rx: "20", fill: Ink, opacity: "0.15" }),
          h.path.attrs({
            d: "M-42 -8a12 12 0 0 1 16-14a12 12 0 0 1 20-2a12 12 0 0 1 20 0a12 12 0 0 1 22 6a12 12 0 0 1 6 22a12 12 0 0 1-16 14a12 12 0 0 1-20 2a12 12 0 0 1-20 0a12 12 0 0 1-22-4a12 12 0 0 1-6-24z",
            fill: T.leaf,
            ...line(4)
          }),
          h.circle.attrs({ cx: "-22", cy: "-4", r: "6", fill: T.leafLight }),
          h.circle.attrs({ cx: "4", cy: "4", r: "6", fill: T.leafDark }),
          h.circle.attrs({ cx: "24", cy: "-6", r: "5", fill: T.leafLight })
        ]
    }
  })()
  return h.g
    .key(key)
    .attr("transform", at(x, y, scale))
    .children(shapes)
}

export const ThingSymbol = <M>(h: Html.H<M>, kind: ThingKind, key: string, x: number, y: number, scale: number) => {
  const color = SymbolColors[kind]
  const shape = (() => {
    switch (kind) {
      case "tree":
        return [h.path.attrs({ d: "M0 -30L28 22H-28z", fill: color, ...line(4) })]
      case "bench":
        return [h.rect.attrs({ x: "-30", y: "-10", width: "60", height: "20", rx: "3", fill: color, ...line(4) })]
      case "rock":
        return [h.path.attrs({ d: "M0 -28L26 0L0 28L-26 0z", fill: color, ...line(4) })]
      case "tower":
        return [h.rect.attrs({ x: "-22", y: "-22", width: "44", height: "44", fill: color, ...line(4) })]
      case "flowers":
        return [
          h.path.attrs({
            d: "M0 -28L8 -9L28 -9L12 4L18 24L0 12L-18 24L-12 4L-28 -9L-8 -9z",
            fill: color,
            ...line(3.5)
          })
        ]
      case "fountain":
        return [
          h.circle.attrs({ cx: "0", cy: "0", r: "26", fill: "none", stroke: color, "stroke-width": "9" }),
          h.circle.attrs({ cx: "0", cy: "0", r: "8", fill: color })
        ]
      case "pond":
        return [
          h.path.attrs({
            d: "M-30 0c10-14 20-14 30 0s20 14 30 0 M-30 14c10-14 20-14 30 0s20 14 30 0 M-30 -14c10-14 20-14 30 0s20 14 30 0",
            fill: "none",
            stroke: color,
            "stroke-width": "6",
            "stroke-linecap": "round"
          })
        ]
      case "well":
        return [
          h.circle.attrs({ cx: "0", cy: "0", r: "24", fill: color, ...line(4) }),
          h.circle.attrs({ cx: "0", cy: "0", r: "11", fill: White, ...line(3) })
        ]
      case "hedge":
        return [h.rect.attrs({ x: "-34", y: "-12", width: "68", height: "24", rx: "12", fill: color, ...line(4) })]
    }
  })()
  return h.g
    .key(key)
    .attr("transform", at(x, y, scale))
    .children(shape)
}

export const Chest = <M>(h: Html.H<M>, key: string, x: number, y: number, scale: number, open: boolean) =>
  h.g
    .key(key)
    .attr("transform", at(x, y, scale))
    .children(
      h.ellipse.attrs({ cx: "0", cy: "20", rx: "40", ry: "14", fill: G.dirt, ...line(3) }),
      open &&
        h.g.children(
          h.path.attrs({ d: "M-30 -6l-6 -22h72l-6 22z", fill: G.chestDark, ...line(4) }),
          h.circle.attrs({ cx: "-12", cy: "-8", r: "9", fill: G.gold, ...line(3) }),
          h.circle.attrs({ cx: "8", cy: "-12", r: "9", fill: G.gold, ...line(3) }),
          h.circle.attrs({ cx: "22", cy: "-6", r: "7", fill: G.gold, ...line(3) })
        ),
      h.rect.attrs({ x: "-30", y: "-6", width: "60", height: "32", rx: "5", fill: G.chest, ...line(4) }),
      !open && h.path.attrs({ d: "M-30 -6c0-18 60-18 60 0", fill: G.chestDark, ...line(4) }),
      h.rect.attrs({ x: "-30", y: "4", width: "60", height: "6", fill: G.gold, ...line(2.5) }),
      h.rect.attrs({ x: "-6", y: "0", width: "12", height: "14", rx: "2", fill: G.gold, ...line(3) })
    )

export const Cross = <M>(h: Html.H<M>, key: string, x: number, y: number, scale: number) =>
  h.g
    .key(key)
    .attr("transform", at(x, y, scale))
    .children(
      h.path.attrs({
        d: "M-24 -24L24 24 M24 -24L-24 24",
        stroke: White,
        "stroke-width": "20",
        "stroke-linecap": "round"
      }),
      h.path.attrs({
        d: "M-24 -24L24 24 M24 -24L-24 24",
        stroke: G.cross,
        "stroke-width": "12",
        "stroke-linecap": "round"
      })
    )

export const GateArch = <M>(h: Html.H<M>, key: string, x: number, y: number, scale: number) =>
  h.g
    .key(key)
    .attr("transform", at(x, y, scale))
    .children(
      h.path.attrs({ d: "M-34 22V-6a34 34 0 0 1 68 0V22z", fill: G.wallDark, ...line(4) }),
      h.path.attrs({ d: "M-22 22V-4a22 22 0 0 1 44 0V22z", fill: G.gate, ...line(4) }),
      h.path.attrs({ d: "M0 -26V22 M-22 4H22", stroke: G.gateDark, "stroke-width": "3" })
    )

export const Footprints = <M>(h: Html.H<M>, key: string, x: number, y: number) =>
  h.g
    .key(key)
    .attr("transform", at(x, y))
    .children(
      h.ellipse.attrs({ cx: "-9", cy: "8", rx: "6", ry: "9", fill: G.footprint, opacity: "0.55" }),
      h.ellipse.attrs({ cx: "9", cy: "-8", rx: "6", ry: "9", fill: G.footprint, opacity: "0.55" })
    )

export const NotHere = <M>(h: Html.H<M>, key: string, x: number, y: number) =>
  h.g
    .key(key)
    .attr("transform", at(x, y))
    .children(
      h.ellipse.attrs({ cx: "0", cy: "26", rx: "18", ry: "7", fill: G.dirt, opacity: "0.55" }),
      h.path.attrs({ d: "M-4 26c-6-8 0-16 4-20c4 4 10 12 4 20", fill: T.lily, stroke: Ink, "stroke-width": "2" })
    )
