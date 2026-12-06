export const OppositeKinds = ["size", "fill", "count", "shade", "length", "width"] as const
export type OppositeKind = (typeof OppositeKinds)[number]

export const OppositePoles = {
  size: ["big", "small"],
  fill: ["full", "empty"],
  count: ["many", "few"],
  shade: ["dark", "light"],
  length: ["long", "short"],
  width: ["thick", "thin"]
} as const satisfies Record<OppositeKind, readonly [string, string]>
export type OppositePole = (typeof OppositePoles)[OppositeKind][number]

export const OppositeInks = {
  ball: "#E53935",
  glass: "#E3F2FD",
  juice: "#FB8C00",
  bowl: "#8D6E63",
  berry: "#E53935",
  leaf: "#43A047",
  balloon: "#1E88E5",
  pencil: "#FDD835",
  wood: "#FFCC80",
  eraser: "#F48FB1",
  rope: "#8E24AA"
} as const
