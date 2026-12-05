import type { Html } from "@effect/ui/html"
import { HuntDecor } from "../../../constants/color-hunt.ts"
import type { HuntSceneId } from "../../../constants/color-hunt.ts"

const d = HuntDecor

const Box = <M>(h: Html.H<M>, x: number, y: number, width: number, height: number, fill: string, rx = 0) =>
  h.rect.attrs({
    x: x.toFixed(1),
    y: y.toFixed(1),
    width: width.toFixed(1),
    height: height.toFixed(1),
    rx: String(rx),
    fill
  })

const Blob = <M>(h: Html.H<M>, cx: number, cy: number, rx: number, ry: number, fill: string) =>
  h.ellipse.attrs({ cx: cx.toFixed(1), cy: cy.toFixed(1), rx: rx.toFixed(1), ry: ry.toFixed(1), fill })

const Cloud = <M>(h: Html.H<M>, key: string, x: number, y: number, scale: number) =>
  h.g
    .key(key)
    .attr("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale})`)
    .children(Blob(h, 0, 0, 46, 22, d.cloud), Blob(h, -26, 6, 30, 18, d.cloud), Blob(h, 28, 6, 32, 18, d.cloud))

const Sun = <M>(h: Html.H<M>, x: number, y: number) =>
  h.g.attr("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`).children(
    h.circle.attrs({ r: "86", fill: d.sunGlow }),
    h.circle.attrs({ r: "58", fill: d.sun }),
    h.circle.attrs({ cx: "-20", cy: "-8", r: "6", fill: d.ink, opacity: "0.6" }),
    h.circle.attrs({ cx: "20", cy: "-8", r: "6", fill: d.ink, opacity: "0.6" }),
    h.path.attrs({
      d: "M-22 14 Q0 32 22 14",
      fill: "none",
      stroke: d.ink,
      "stroke-width": "5",
      "stroke-linecap": "round",
      opacity: "0.6"
    })
  )

const Room = <M>(h: Html.H<M>, width: number, height: number) => {
  const floor = height * 0.66
  const stripes = Math.ceil(width / 90)
  const shelfY = height * 0.3 + 62
  return [
    Box(h, 0, 0, width, floor, d.wall),
    ...Array.from({ length: stripes }, (_, index) =>
      Box(h, index * 90 + 30, 0, 30, floor, d.wallStripe).key(`stripe-${index}`)
    ),
    Box(h, width * 0.03, height * 0.025, width * 0.3, height * 0.17, d.frame, 18),
    Box(h, width * 0.03 + 12, height * 0.025 + 12, width * 0.3 - 24, height * 0.17 - 24, d.glass, 10),
    Cloud(h, "cloud", width * 0.12, height * 0.09, 0.8),
    Box(h, width * 0.18 - 4, height * 0.025, 8, height * 0.17, d.frame),
    Box(h, width * 0.03, height * 0.11 - 4, width * 0.3, 8, d.frame),
    Box(h, width * 0.36, shelfY, width * 0.62, 18, d.shelf, 8),
    Box(h, 0, floor, width, height - floor, d.floor),
    ...Array.from({ length: 4 }, (_, index) =>
      Box(h, 0, floor + ((height - floor) / 4) * index, width, 4, d.floorLine).key(`board-${index}`)
    ),
    Blob(h, width * 0.5, height * 0.86, width * 0.42, height * 0.11, d.rugEdge),
    Blob(h, width * 0.5, height * 0.86, width * 0.38, height * 0.085, d.rug)
  ]
}

const Park = <M>(h: Html.H<M>, width: number, height: number) => [
  Box(h, 0, 0, width, height, d.sky),
  Box(h, 0, height * 0.3, width, height * 0.3, d.skyLow),
  Sun(h, width * 0.9, height * 0.1),
  Cloud(h, "cloud-a", width * 0.2, height * 0.06, 1),
  Cloud(h, "cloud-b", width * 0.62, height * 0.15, 0.8),
  Blob(h, width * 0.2, height * 0.62, width * 0.55, height * 0.2, d.hillFar),
  Blob(h, width * 0.85, height * 0.6, width * 0.5, height * 0.18, d.hillFar),
  Box(h, 0, height * 0.6, width, height * 0.4, d.hill),
  h.path.attrs({
    d: `M${width * 0.38} ${height} C${width * 0.45} ${height * 0.85} ${width * 0.2} ${height * 0.75} ${width * 0.5} ${height * 0.6} L${width * 0.6} ${height * 0.6} C${width * 0.35} ${height * 0.75} ${width * 0.65} ${height * 0.85} ${width * 0.62} ${height} Z`,
    fill: d.path
  })
]

const Beach = <M>(h: Html.H<M>, width: number, height: number) => {
  const sea = height * 0.3
  const sand = height * 0.58
  return [
    Box(h, 0, 0, width, sea, d.sky),
    Sun(h, width * 0.09, height * 0.1),
    Cloud(h, "cloud-a", width * 0.55, height * 0.07, 0.9),
    Box(h, 0, sea, width, sand - sea, d.sea),
    Box(h, 0, sea + (sand - sea) * 0.55, width, (sand - sea) * 0.45, d.seaDeep),
    ...Array.from({ length: 6 }, (_, index) =>
      h.path.key(`wave-${index}`).attrs({
        d: `M${(index * width) / 6 + 20} ${sea + 40 + (index % 2) * 50} q22 -16 44 0 q22 16 44 0`,
        fill: "none",
        stroke: d.foam,
        "stroke-width": "6",
        "stroke-linecap": "round"
      })
    ),
    h.path.attrs({
      d: `M0 ${sand} C${width * 0.25} ${sand - 30} ${width * 0.6} ${sand + 30} ${width} ${sand - 10} L${width} ${height} L0 ${height} Z`,
      fill: d.sand
    }),
    ...Array.from({ length: 14 }, (_, index) =>
      h.circle.key(`grain-${index}`).attrs({
        cx: ((((index * 137) % 97) / 97) * width).toFixed(1),
        cy: (sand + 40 + (((index * 61) % 89) / 89) * (height - sand - 60)).toFixed(1),
        r: "5",
        fill: d.sandDot
      })
    )
  ]
}

const Kitchen = <M>(h: Html.H<M>, width: number, height: number) => {
  const counter = height * 0.6
  const tile = 70
  return [
    Box(h, 0, 0, width, counter, d.tile),
    ...Array.from({ length: Math.ceil(width / tile) }, (_, index) =>
      Box(h, index * tile, 0, 3, counter, d.tileLine).key(`column-${index}`)
    ),
    ...Array.from({ length: Math.ceil(counter / tile) }, (_, index) =>
      Box(h, 0, index * tile, width, 3, d.tileLine).key(`row-${index}`)
    ),
    Box(h, width * 0.3, height * 0.02, width * 0.4, height * 0.17, d.frame, 18),
    Box(h, width * 0.3 + 12, height * 0.02 + 12, width * 0.4 - 24, height * 0.17 - 24, d.glass, 10),
    Cloud(h, "cloud", width * 0.44, height * 0.1, 0.8),
    Box(h, width * 0.5 - 4, height * 0.02, 8, height * 0.17, d.frame),
    Box(h, 0, height * 0.3 + 62, width, 18, d.shelf, 8),
    Box(h, 0, counter, width, height - counter, d.cabinet),
    Box(h, 0, counter, width, 26, d.counterTop),
    ...Array.from({ length: 3 }, (_, index) =>
      Box(h, (width / 3) * index + 3, counter + 26, 6, height - counter, d.counter).key(`door-${index}`)
    )
  ]
}

export const HuntBackdrop = <M>(h: Html.H<M>, scene: HuntSceneId, width: number, height: number) => {
  switch (scene) {
    case "room":
      return Room(h, width, height)
    case "park":
      return Park(h, width, height)
    case "beach":
      return Beach(h, width, height)
    case "kitchen":
      return Kitchen(h, width, height)
  }
}
