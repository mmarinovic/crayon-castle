import type { Html } from "@effect/ui/html"
import { FlowerCenters, GardenIconColors, GardenInk, GardenLeaf } from "../../../constants/garden-brush.ts"
import { petalLayout } from "../../../engine/garden-brush.ts"
import type { FlowerShape, GardenTool } from "../../../engine/garden-brush.ts"
import { shadeHex } from "../../../engine/color.ts"

const line = { stroke: GardenInk, "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" }

const frame = <M>(h: Html.H<M>) =>
  h.svg.class("size-9 compact:size-8").attrs({ viewBox: "0 0 36 36", fill: "none", "aria-hidden": "true" })

const petalCounts: Record<FlowerShape, number> = { daisy: 12, tulip: 3, rose: 5, star: 5, poppy: 5 }

export const FlowerIcon = <M>(h: Html.H<M>, shape: FlowerShape, color: string) => {
  const petals = petalLayout(shape, petalCounts[shape], 15, 1, -Math.PI / 2)
  return frame(h).children(
    ...petals.map((petal, index) =>
      h.ellipse.key(String(index)).attrs({
        cx: "0",
        cy: "0",
        rx: (petal.length * (shape === "star" ? 0.9 : 1)).toFixed(2),
        ry: (petal.width * (shape === "star" ? 0.6 : 1)).toFixed(2),
        fill: petal.ring === 0 ? color : shadeHex(color, -0.15 * petal.ring),
        stroke: GardenInk,
        "stroke-width": "1.4",
        transform: `translate(18 ${shape === "tulip" ? 22 : 18}) rotate(${((petal.angle * 180) / Math.PI).toFixed(1)}) translate(${petal.distance.toFixed(2)} 0)`
      })
    ),
    shape !== "tulip" &&
      h.circle.attrs({
        cx: "18",
        cy: "18",
        r: shape === "rose" ? "2.2" : "3.6",
        fill: FlowerCenters[shape],
        stroke: GardenInk,
        "stroke-width": "1.4"
      })
  )
}

export const ToolIcon = <M>(h: Html.H<M>, tool: GardenTool, ink: string) => {
  switch (tool) {
    case "seeds":
      return frame(h).children(
        h.path.attrs({ d: "M4 30h28", ...line }),
        ...[
          [10, 22, -30],
          [18, 18, 10],
          [26, 23, 40]
        ].map(([x, y, turn]) =>
          h.ellipse.key(`${x}`).attrs({
            cx: String(x),
            cy: String(y),
            rx: "3.2",
            ry: "5",
            fill: GardenIconColors.seeds,
            transform: `rotate(${turn} ${x} ${y})`,
            ...line
          })
        )
      )
    case "vine":
      return frame(h).children(
        h.path.attrs({
          d: "M6 30c4-10 14-6 14-14s-8-8-6-2",
          ...line,
          stroke: GardenIconColors.vine,
          "stroke-width": "3"
        }),
        h.path.attrs({ d: "M20 16c4-4 9-3 10-8", ...line, stroke: GardenIconColors.vine, "stroke-width": "2.5" }),
        h.path.attrs({ d: "M10 24c-4-2-5-6-3-8 3 1 4 5 3 8z", fill: GardenLeaf.vine, ...line }),
        h.path.attrs({ d: "M24 22c4-1 7 1 7 4-3 1-6 0-7-4z", fill: GardenLeaf.vine, ...line })
      )
    case "grass":
      return frame(h).children(
        h.path.attrs({
          d: "M6 31c1-8 2-13 4-18 0 6 1 12 2 18z M13 31c0-9 2-16 5-22 0 8 0 15 1 22z M20 31c1-7 4-13 8-17-2 6-3 12-3 17z",
          fill: GardenIconColors.grass,
          ...line
        }),
        h.path.attrs({ d: "M4 31h28", ...line })
      )
    case "flower":
      return FlowerIcon(h, "daisy", ink)
    case "rain":
      return frame(h).children(
        h.path.attrs({
          d: "M10 18a5 5 0 0 1 1-10 7 7 0 0 1 13 1 4.5 4.5 0 0 1 1 9z",
          fill: GardenIconColors.cloud,
          ...line
        }),
        h.path.attrs({
          d: "M12 23l-2 5 M19 23l-2 5 M26 23l-2 5",
          ...line,
          stroke: GardenIconColors.rain,
          "stroke-width": "3"
        })
      )
    case "sunshine":
      return frame(h).children(
        h.circle.attrs({ cx: "18", cy: "18", r: "7", fill: GardenIconColors.sunshine, ...line }),
        h.path.attrs({
          d: "M18 3v5 M18 28v5 M3 18h5 M28 18h5 M7.4 7.4l3.5 3.5 M25.1 25.1l3.5 3.5 M7.4 28.6l3.5-3.5 M25.1 10.9l3.5-3.5",
          ...line,
          stroke: GardenIconColors.sunshine,
          "stroke-width": "3"
        })
      )
  }
}
