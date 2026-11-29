import type { Point, Rgba } from "../../domain/coloring.ts"
import type { History } from "../../engine/history.ts"
import type { Layers, Snapshot } from "../layers.ts"
import type { LineLayer } from "../../engine/line-layer.ts"
import type { Paint } from "../../engine/paint.ts"

export interface ToolContext {
  readonly layers: Layers
  readonly history: History<Snapshot>
  readonly lineLayer: () => LineLayer | null
  readonly paint: () => Paint
  readonly brushSize: () => number
  readonly scale: number
  readonly sticker: () => { readonly image: CanvasImageSource; readonly size: number } | null
  readonly pen: () => {
    readonly erase: boolean
    readonly width: number
    readonly snapRadius: number
    readonly color: Rgba
  }
  readonly onInkChange: () => void
  readonly onChange: (kind: "fill" | "stroke" | "sticker", at: Point) => void
}

export interface ColoringTool {
  press(at: Point): void
  drag(at: Point): void
  release(): void
  cancel(): void
}
