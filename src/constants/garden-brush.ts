import type { FlowerShape } from "../engine/garden-brush.ts"
import { BrandSun, Ink } from "./brand.ts"

export const GardenSky = { top: "#7cc8ff", middle: "#bfe6ff", bottom: "#fff3c9" } as const

export const GardenSun = { core: "#ffd84a", glow: "rgba(255, 246, 196, 0.75)", ray: "rgba(255, 196, 0, 0.55)" } as const

export const GardenCloud = "rgba(255, 255, 255, 0.92)"

export const GardenHills = ["#a5dc8b", "#8fd17a"] as const

export const GardenSoil = { top: "#8b5e3c", bottom: "#5d3a22", speck: "rgba(255, 236, 210, 0.18)" } as const

export const GardenGrass = ["#4caf50", "#66bb6a", "#2e7d32"] as const

export const GardenStem = { fill: "#3f9b45", edge: "#2b6e31" } as const

export const GardenLeaf = { fill: "#5cbf4f", vein: "#2f7d34", vine: "#7ccf5a" } as const

export const FlowerCenters: Record<FlowerShape, string> = {
  daisy: "#ffcf33",
  tulip: "#ffffff",
  rose: "#ffffff",
  star: "#fff3a0",
  poppy: Ink
}

export const GardenInk = Ink

export const GardenRain = { drop: "rgba(64, 156, 255, 0.85)", cloud: "#ffffff", shade: "#cfe3f7" } as const

export const GardenSunshine = { ray: "rgba(255, 205, 40, 0.9)", glow: "rgba(255, 230, 120, 0.45)" } as const

export const LadybugColors = { shell: "#e53935", spots: Ink, head: Ink } as const

export const BeeColors = { body: BrandSun, stripe: Ink, wing: "rgba(255, 255, 255, 0.8)" } as const

export const ButterflyWings = ["#ff8fb8", "#b39ddb", "#4fc3f7", "#ffb74d", "#81c784"] as const

export const GardenIconColors = {
  seeds: "#8b5e3c",
  vine: "#43a047",
  grass: "#66bb6a",
  flower: "#f06292",
  rain: "#1e88e5",
  sunshine: "#ffb300",
  cloud: "#ffffff"
} as const
