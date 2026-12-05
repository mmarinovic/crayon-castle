import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import type { Artwork } from "../domain/artwork.ts"
import type { BoardChange, ColoringMode, Point, ToolSettings } from "../domain/coloring.ts"
import { BrushTool } from "./tools/brush-tool.ts"
import { FillTool } from "./tools/fill-tool.ts"
import { PenTool } from "./tools/pen-tool.ts"
import { OutlineInk } from "../constants/brand.ts"
import { StickerTool } from "./tools/sticker-tool.ts"
import type { ColoringTool, ToolContext } from "./tools/tool.ts"
import { History, historyLimit } from "../engine/history.ts"
import { compose, restoreSnapshot, snapshotOf } from "./layers.ts"
import type { Layers, Snapshot } from "./layers.ts"
import type { LineArt } from "./line-art.ts"
import type { LineLayer } from "../engine/line-layer.ts"
import { resolvePaint } from "../engine/paint.ts"
import { PaintSurface } from "./paint-surface.ts"
import { PointerRouter } from "./pointer-router.ts"

export interface ColoringBoardOptions {
  readonly host: HTMLElement
  readonly size: number
  readonly artUrl: string
  readonly guideUrl: string | null
  readonly settings: ToolSettings
  readonly stickers: ReadonlyMap<string, HTMLImageElement>
  readonly zoomOutLabel: string
  readonly onChange: (change: BoardChange, at: Point) => void
}

const Layer = "absolute inset-0 size-full"

const canvas = (className: string, size: number): HTMLCanvasElement => {
  const element = document.createElement("canvas")
  element.className = className
  element.width = element.height = size
  return element
}

export class ColoringBoard {
  readonly #host: HTMLElement
  readonly size: number
  readonly #layers: Layers
  readonly #history: History<Snapshot>
  readonly #tools: Record<ColoringMode, ColoringTool>
  readonly #router: PointerRouter
  readonly #stickers: ReadonlyMap<string, HTMLImageElement>
  #settings: ToolSettings
  #lineLayer: LineLayer | null = null
  #baseLines: Uint8Array | null = null

  static make(options: ColoringBoardOptions): Effect.Effect<ColoringBoard, CanvasContextUnavailable> {
    return Effect.gen(function* () {
      const size = options.size
      const paint = yield* PaintSurface.open(canvas(Layer, size))
      const ink = yield* PaintSurface.open(canvas(`${Layer} pointer-events-none`, size))
      const stickers = yield* PaintSurface.open(canvas(`${Layer} pointer-events-none`, size))
      const lines = canvas(`${Layer} pointer-events-none invisible`, size)
      return new ColoringBoard(options, { paint, lines, ink, stickers })
    })
  }

  private constructor(options: ColoringBoardOptions, layers: Layers) {
    const size = options.size
    const scale = size / AppConfig.canvasSize
    this.size = size
    const layerBytes = size * size * 4 * 2
    this.#history = new History<Snapshot>(historyLimit(AppConfig.undoLimit, layerBytes))
    this.#host = options.host
    this.#settings = options.settings
    this.#stickers = options.stickers

    const zoomer = document.createElement("div")
    zoomer.className = "absolute inset-0 origin-top-left"
    const art = document.createElement("img")
    art.className = `${Layer} pointer-events-none mix-blend-multiply select-none [-webkit-user-drag:none]`
    art.alt = ""
    art.src = options.artUrl
    const guide = document.createElement("img")
    guide.className = `${Layer} pointer-events-none select-none [-webkit-user-drag:none]`
    guide.alt = ""
    guide.hidden = options.guideUrl === null
    if (options.guideUrl !== null) {
      guide.src = options.guideUrl
    }
    zoomer.append(layers.paint.canvas, layers.lines, art, guide, layers.ink.canvas, layers.stickers.canvas)

    const resetButton = document.createElement("button")
    resetButton.type = "button"
    resetButton.className =
      "absolute right-2.5 bottom-2.5 px-3.5 py-1.5 border-3 border-ink rounded-full bg-sun shadow-hard-3"
    resetButton.textContent = options.zoomOutLabel
    resetButton.hidden = true
    this.#host.replaceChildren(zoomer, resetButton)

    this.#layers = layers

    const context: ToolContext = {
      layers: this.#layers,
      history: this.#history,
      lineLayer: () => this.#lineLayer,
      paint: () => resolvePaint(this.#settings.ink, this.#settings.finish),
      brushSize: () => this.#settings.brushSize * scale,
      scale,
      sticker: () => {
        const image = this.#stickers.get(this.#settings.sticker)
        return image ? { image, size: this.#settings.stickerSize * scale } : null
      },
      pen: () => ({
        erase: this.#settings.penErase,
        width: AppConfig.pen.width * scale,
        snapRadius: Math.round(AppConfig.pen.snapRadius * scale),
        color: { ...OutlineInk, a: 255 }
      }),
      onInkChange: () => this.#syncInk(),
      onChange: options.onChange
    }
    this.#tools = {
      fill: new FillTool(context),
      brush: new BrushTool(context),
      pen: new PenTool(context),
      sticker: new StickerTool(context)
    }

    this.#router = new PointerRouter({
      board: this.#host,
      zoomer,
      resetButton,
      canvasSize: size,
      tool: () => this.#tools[this.#settings.mode]
    })
  }

  configure(settings: ToolSettings): void {
    this.#settings = settings
  }

  showLineArt(lineArt: LineArt): void {
    this.#lineLayer = lineArt.layer
    this.#baseLines = lineArt.layer.alpha.slice()
    this.#layers.lines.getContext("2d")?.putImageData(lineArt.overlay, 0, 0)
    this.#syncInk()
  }

  restore(images: {
    readonly paint: HTMLImageElement | null
    readonly ink: HTMLImageElement | null
    readonly stickers: HTMLImageElement | null
  }): void {
    if (images.paint) {
      this.#layers.paint.draw(images.paint)
    }
    if (images.ink) {
      this.#layers.ink.draw(images.ink)
      this.#syncInk()
    }
    if (images.stickers) {
      this.#layers.stickers.draw(images.stickers)
    }
  }

  undo(): void {
    const previous = this.#history.pop()
    if (previous) {
      restoreSnapshot(previous)
      this.#syncInk()
    }
  }

  clear(): void {
    this.#history.push(snapshotOf(this.#layers.paint, this.#layers.ink, this.#layers.stickers))
    this.#layers.paint.clear()
    this.#layers.ink.clear()
    this.#layers.stickers.clear()
    this.#syncInk()
  }

  artwork(): Artwork {
    const { paint, ink, stickers } = this.#layers
    return {
      paint: paint.isBlank() ? null : paint.toDataUrl(),
      ink: ink.isBlank() ? null : ink.toDataUrl(),
      stickers: stickers.isBlank() ? null : stickers.toDataUrl()
    }
  }

  compose(size: number): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable> {
    return compose(this.#layers, size)
  }

  destroy(): void {
    this.#router.destroy()
    this.#host.replaceChildren()
  }

  #syncInk(): void {
    const layer = this.#lineLayer
    const base = this.#baseLines
    if (!layer || !base) {
      return
    }
    const ink = this.#layers.ink.snapshot().data
    for (let i = 0; i < base.length; i++) {
      const alpha = Math.max(base[i] ?? 0, ink[i * 4 + 3] ?? 0)
      layer.alpha[i] = alpha
      layer.wall[i] = alpha > AppConfig.fill.wallThreshold ? 1 : 0
    }
  }
}
