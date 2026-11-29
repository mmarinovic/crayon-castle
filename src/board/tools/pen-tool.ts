import type { Point } from "../../domain/coloring.ts"
import { nearestWall } from "../../engine/line-layer.ts"
import { restoreSnapshot, snapshotOf } from "../layers.ts"
import type { Snapshot } from "../layers.ts"
import type { ColoringTool, ToolContext } from "./tool.ts"

export class PenTool implements ColoringTool {
  readonly #ctx: ToolContext
  #first: Point | null = null
  #last: Point | null = null
  #before: Snapshot | null = null

  constructor(ctx: ToolContext) {
    this.#ctx = ctx
  }

  press(at: Point): void {
    this.#before = snapshotOf(this.#ctx.layers.ink)
    this.#first = at
    this.#last = at
    this.#draw(at, at)
  }

  drag(at: Point): void {
    if (!this.#last) {
      return
    }
    this.#draw(this.#last, at)
    this.#last = at
  }

  release(): void {
    if (this.#before && this.#first && this.#last) {
      if (!this.#ctx.pen().erase) {
        this.#close(this.#first)
        this.#close(this.#last)
      }
      this.#ctx.history.push(this.#before)
      this.#ctx.onInkChange()
      this.#ctx.onChange("stroke", this.#last)
    }
    this.#first = null
    this.#last = null
    this.#before = null
  }

  cancel(): void {
    if (this.#before) {
      restoreSnapshot(this.#before)
    }
    this.#first = null
    this.#last = null
    this.#before = null
  }

  #close(end: Point): void {
    const layer = this.#ctx.lineLayer()
    if (!layer) {
      return
    }
    const target = nearestWall(layer, end.x, end.y, this.#ctx.pen().snapRadius)
    if (target) {
      this.#draw(end, target)
    }
  }

  #draw(from: Point, to: Point): void {
    const pen = this.#ctx.pen()
    this.#ctx.layers.ink.stroke(
      from,
      to,
      pen.erase ? { kind: "erase" } : { kind: "solid", color: pen.color },
      pen.erase ? pen.width * 4 : pen.width
    )
  }
}
