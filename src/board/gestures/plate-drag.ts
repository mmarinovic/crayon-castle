import { Mount } from "@effect/ui"
import { Effect, Queue, Schema, Stream } from "effect"
import { AppConfig } from "../../config.ts"

export type PlateGesture =
  | { readonly _tag: "Pressed"; readonly index: number; readonly x: number; readonly y: number }
  | { readonly _tag: "Dragged"; readonly x: number; readonly y: number }
  | { readonly _tag: "Released"; readonly x: number; readonly y: number; readonly moved: boolean }

const plateAt = (x: number, y: number): number | null => {
  const value = document.elementFromPoint(x, y)?.closest("[data-plate]")?.getAttribute("data-plate")
  return value === null || value === undefined ? null : Number(value)
}

const attachPlateDrag = (node: HTMLElement, grid: number, send: (gesture: PlateGesture) => void): (() => void) => {
  let pointer: number | null = null
  let startX = 0
  let startY = 0
  let moved = false
  const toBed = (event: PointerEvent): { readonly x: number; readonly y: number } => {
    const rect = node.querySelector("[data-bed]")?.getBoundingClientRect()
    return rect === undefined || rect.width === 0
      ? { x: -1, y: -1 }
      : { x: ((event.clientX - rect.left) / rect.width) * grid, y: ((event.clientY - rect.top) / rect.height) * grid }
  }
  const down = (event: PointerEvent) => {
    if (pointer !== null || (event.pointerType === "mouse" && event.button !== 0)) {
      return
    }
    const index = plateAt(event.clientX, event.clientY)
    if (index === null) {
      return
    }
    event.preventDefault()
    pointer = event.pointerId
    startX = event.clientX
    startY = event.clientY
    moved = false
    node.setPointerCapture?.(event.pointerId)
    send({ _tag: "Pressed", index, ...toBed(event) })
  }
  const move = (event: PointerEvent) => {
    if (event.pointerId !== pointer) {
      return
    }
    if (!moved && Math.hypot(event.clientX - startX, event.clientY - startY) < AppConfig.inkPress.dragSlop) {
      return
    }
    moved = true
    send({ _tag: "Dragged", ...toBed(event) })
  }
  const up = (event: PointerEvent) => {
    if (event.pointerId !== pointer) {
      return
    }
    pointer = null
    send({ _tag: "Released", ...toBed(event), moved })
  }
  const cancel = (event: PointerEvent) => {
    if (event.pointerId !== pointer) {
      return
    }
    pointer = null
    send({ _tag: "Released", x: -100, y: -100, moved: true })
  }
  node.addEventListener("pointerdown", down)
  node.addEventListener("pointermove", move)
  node.addEventListener("pointerup", up)
  node.addEventListener("pointercancel", cancel)
  return () => {
    node.removeEventListener("pointerdown", down)
    node.removeEventListener("pointermove", move)
    node.removeEventListener("pointerup", up)
    node.removeEventListener("pointercancel", cancel)
  }
}

export const TrackPlateDrag = Mount.makeStream(
  "TrackPlateDrag",
  { args: { table: Schema.String, grid: Schema.Number } },
  (node: HTMLElement, args) =>
    Stream.callback<PlateGesture>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => attachPlateDrag(node, args.grid, (gesture) => Queue.offerUnsafe(queue, gesture))),
        (detach) => Effect.sync(detach)
      )
    )
)
