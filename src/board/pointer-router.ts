import type { Point } from "../domain/coloring.ts"
import type { ColoringTool } from "./tools/tool.ts"
import { AppConfig } from "../config.ts"
import { IDENTITY, clampView, distance, midpoint, pinch, zoomAt } from "../engine/zoom.ts"
import type { PinchStart, View } from "../engine/zoom.ts"

export interface PointerRouterOptions {
  readonly board: HTMLElement
  readonly zoomer: HTMLElement
  readonly resetButton: HTMLElement
  readonly canvasSize: number
  readonly tool: () => ColoringTool
}

export class PointerRouter {
  readonly #options: PointerRouterOptions
  readonly #pointers = new Map<number, Point>()
  readonly #listeners = new AbortController()
  #toolPointer: number | null = null
  #pinch: PinchStart | null = null
  #view: View = IDENTITY

  constructor(options: PointerRouterOptions) {
    this.#options = options
    const signal = this.#listeners.signal
    const { board, resetButton } = options
    board.addEventListener("pointerdown", (event) => this.#down(event), { signal })
    board.addEventListener("pointermove", (event) => this.#move(event), { signal })
    board.addEventListener("pointerup", (event) => this.#up(event, false), { signal })
    board.addEventListener("pointercancel", (event) => this.#up(event, true), { signal })
    board.addEventListener("wheel", (event) => this.#wheel(event), { passive: false, signal })
    resetButton.addEventListener("click", () => this.resetZoom(), { signal })
  }

  resetZoom(): void {
    this.#apply(IDENTITY)
  }

  destroy(): void {
    this.#listeners.abort()
  }

  #toCanvas(clientX: number, clientY: number, rect: DOMRect = this.#options.zoomer.getBoundingClientRect()): Point {
    const size = this.#options.canvasSize
    return { x: ((clientX - rect.left) / rect.width) * size, y: ((clientY - rect.top) / rect.height) * size }
  }

  #local(event: PointerEvent | WheelEvent): Point {
    const rect = this.#options.board.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  #boardSize(): number {
    return this.#options.board.clientWidth
  }

  #down(event: PointerEvent): void {
    if (event.target === this.#options.resetButton) {
      return
    }
    event.preventDefault()
    this.#options.board.setPointerCapture(event.pointerId)
    this.#pointers.set(event.pointerId, this.#local(event))
    if (this.#pointers.size === 2) {
      this.#cancelTool()
      const [a, b] = [...this.#pointers.values()]
      if (!a || !b) {
        return
      }
      this.#pinch = { view: this.#view, mid: midpoint(a, b), distance: distance(a, b) }
      return
    }
    if (this.#pointers.size === 1) {
      this.#toolPointer = event.pointerId
      this.#options.tool().press(this.#toCanvas(event.clientX, event.clientY))
    }
  }

  #move(event: PointerEvent): void {
    if (!this.#pointers.has(event.pointerId)) {
      return
    }
    this.#pointers.set(event.pointerId, this.#local(event))
    if (this.#pinch && this.#pointers.size >= 2) {
      const [a, b] = [...this.#pointers.values()]
      if (!a || !b) {
        return
      }
      this.#apply(pinch(this.#pinch, midpoint(a, b), distance(a, b), this.#boardSize()))
      return
    }
    if (event.pointerId !== this.#toolPointer) {
      return
    }
    const tool = this.#options.tool()
    const coalesced = event.getCoalescedEvents?.() ?? []
    const rect = this.#options.zoomer.getBoundingClientRect()
    for (const sample of coalesced.length > 0 ? coalesced : [event]) {
      tool.drag(this.#toCanvas(sample.clientX, sample.clientY, rect))
    }
  }

  #up(event: PointerEvent, cancelled: boolean): void {
    if (!this.#pointers.delete(event.pointerId)) {
      return
    }
    if (event.pointerId === this.#toolPointer) {
      this.#toolPointer = null
      if (cancelled) {
        this.#options.tool().cancel()
      } else {
        this.#options.tool().release()
      }
    }
    if (this.#pointers.size < 2) {
      this.#pinch = null
    }
  }

  #cancelTool(): void {
    if (this.#toolPointer === null) {
      return
    }
    this.#options.tool().cancel()
    this.#toolPointer = null
  }

  #wheel(event: WheelEvent): void {
    if (!event.ctrlKey && this.#view.scale === 1) {
      return
    }
    event.preventDefault()
    const size = this.#boardSize()
    this.#apply(
      event.ctrlKey
        ? zoomAt(this.#view, this.#local(event), Math.exp(-event.deltaY / AppConfig.zoom.wheelSensitivity), size)
        : clampView({ ...this.#view, x: this.#view.x - event.deltaX, y: this.#view.y - event.deltaY }, size)
    )
  }

  #apply(view: View): void {
    this.#view = view
    this.#options.zoomer.style.transform =
      view.scale === 1 ? "" : `translate(${view.x}px, ${view.y}px) scale(${view.scale})`
    this.#options.resetButton.hidden = view.scale === 1
  }
}
