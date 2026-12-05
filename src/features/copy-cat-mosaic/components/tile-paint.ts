import { Mount } from "@effect/ui"
import { Effect, Queue, Schema, Stream } from "effect"

const cellAt = (x: number, y: number, node: HTMLElement): number | null => {
  const tile = document.elementFromPoint(x, y)?.closest("[data-cell]")
  if (tile === null || tile === undefined || !node.contains(tile)) {
    return null
  }
  const value = tile.getAttribute("data-cell")
  return value === null ? null : Number(value)
}

const attachTilePaint = (node: HTMLElement, send: (cell: number) => void): (() => void) => {
  let pointer: number | null = null
  let last: number | null = null
  const down = (event: PointerEvent) => {
    if (pointer !== null || (event.pointerType === "mouse" && event.button !== 0)) {
      return
    }
    const cell = cellAt(event.clientX, event.clientY, node)
    if (cell === null) {
      return
    }
    event.preventDefault()
    pointer = event.pointerId
    last = cell
    node.setPointerCapture?.(event.pointerId)
    send(cell)
  }
  const move = (event: PointerEvent) => {
    if (event.pointerId !== pointer) {
      return
    }
    const cell = cellAt(event.clientX, event.clientY, node)
    if (cell !== null && cell !== last) {
      last = cell
      send(cell)
    }
  }
  const up = (event: PointerEvent) => {
    if (event.pointerId === pointer) {
      pointer = null
      last = null
    }
  }
  node.addEventListener("pointerdown", down)
  node.addEventListener("pointermove", move)
  node.addEventListener("pointerup", up)
  node.addEventListener("pointercancel", up)
  return () => {
    node.removeEventListener("pointerdown", down)
    node.removeEventListener("pointermove", move)
    node.removeEventListener("pointerup", up)
    node.removeEventListener("pointercancel", up)
  }
}

export const TrackTilePaint = Mount.makeStream(
  "TrackTilePaint",
  { args: { grid: Schema.String } },
  (node: HTMLElement) =>
    Stream.callback<number>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => attachTilePaint(node, (cell) => Queue.offerUnsafe(queue, cell))),
        (detach) => Effect.sync(detach)
      )
    )
)
