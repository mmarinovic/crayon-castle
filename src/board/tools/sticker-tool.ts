import type { Point } from "../../domain/coloring.ts"
import { restoreSnapshot, snapshotOf } from "../layers.ts"
import type { Snapshot } from "../layers.ts"
import type { ColoringTool, ToolContext } from "./tool.ts"

export class StickerTool implements ColoringTool {
  readonly #ctx: ToolContext
  #before: Snapshot | null = null
  #at: Point | null = null

  constructor(ctx: ToolContext) {
    this.#ctx = ctx
  }

  press(at: Point): void {
    if (!this.#ctx.sticker()) {
      return
    }
    this.#before = snapshotOf(this.#ctx.layers.stickers)
    this.#place(at)
  }

  drag(at: Point): void {
    if (!this.#before) {
      return
    }
    restoreSnapshot(this.#before)
    this.#place(at)
  }

  release(): void {
    if (this.#before && this.#at) {
      this.#ctx.history.push(this.#before)
      this.#ctx.onChange("sticker", this.#at)
    }
    this.#before = null
    this.#at = null
  }

  cancel(): void {
    if (this.#before) {
      restoreSnapshot(this.#before)
    }
    this.#before = null
    this.#at = null
  }

  #place(at: Point): void {
    const s = this.#ctx.sticker()
    if (!s) {
      return
    }
    this.#at = at
    this.#ctx.layers.stickers.stamp(s.image, at, s.size)
  }
}
