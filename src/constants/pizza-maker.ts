import type { HexColor } from "../domain/coloring.ts"

export const ToppingIds = ["pepperoni", "mushroom", "olive", "pepper", "pineapple", "tomato"] as const
export type Topping = (typeof ToppingIds)[number]

export const ToppingInks: Readonly<Record<Topping, { readonly fill: HexColor; readonly detail: HexColor }>> = {
  pepperoni: { fill: "#B5362C", detail: "#E58A7E" },
  mushroom: { fill: "#F1E3CF", detail: "#B8977A" },
  olive: { fill: "#3B3550", detail: "#8A82B0" },
  pepper: { fill: "#4CAF50", detail: "#2E7D32" },
  pineapple: { fill: "#FFD54F", detail: "#E0A800" },
  tomato: { fill: "#F2483A", detail: "#FF9E8A" }
}

export const PizzaTrims = {
  crust: "#E9B56B",
  crustEdge: "#C98A3E",
  sauce: "#E4553F",
  cheese: "#FFE08A",
  board: "#C68B59",
  card: "#FFF8E1",
  slice: "#FFFFFF",
  stem: "#43A047"
} as const
