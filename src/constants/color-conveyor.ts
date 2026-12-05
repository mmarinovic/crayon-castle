import type { Paint } from "../engine/color-conveyor.ts"
import { BrandPink } from "./brand.ts"
import type { HexColor } from "../domain/coloring.ts"

export const PaintColors: Readonly<Record<Paint, HexColor>> = {
  red: "#E53935",
  yellow: "#FDD835",
  blue: "#1E88E5",
  green: "#43A047",
  orange: "#FB8C00",
  purple: "#8E24AA",
  pink: "#F06292",
  white: "#FFFFFF"
}

export const FactoryColors = {
  rail: "#C98B4E",
  railDark: "#9A6232",
  slot: "#FFF8E1",
  box: "#E9B872",
  boxDark: "#C58F45",
  cap: "#B8B3D6",
  metal: "#D9DDF0",
  spring: BrandPink,
  floor: "#F6EEDC"
} as const
