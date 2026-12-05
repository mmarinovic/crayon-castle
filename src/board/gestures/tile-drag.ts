import { Mount } from "@effect/ui"
import { Effect, Queue, Schema, Stream } from "effect"
import { AppConfig } from "../../config.ts"

export type TileGesture =
  | { readonly _tag: "Pressed"; readonly position: number }
  | { readonly _tag: "Dragged"; readonly x: number; readonly y: number; readonly over: number | null }
  | { readonly _tag: "Released"; readonly over: number | null; readonly moved: boolean }

const positionAt = (x: number, y: number): number | null => {
  const tile = document.elementFromPoint(x, y)?.closest("[data-position]")
  const value = tile?.getAttribute("data-position")
  return value === null || value === undefined ? null : Number(value)
}

const attachTileDrag = (node: HTMLElement, send: (gesture: TileGesture) => void): (() => void) => {
  let pointer: number | null = null
  let startX = 0
  let startY = 0
  let moved = false
  const down = (event: PointerEvent) => {
    if (pointer !== null || (event.pointerType === "mouse" && event.button !== 0)) {
      return
    }
    const position = positionAt(event.clientX, event.clientY)
    if (position === null) {
      return
    }
    event.preventDefault()
    pointer = event.pointerId
    startX = event.clientX
    startY = event.clientY
    moved = false
    node.setPointerCapture?.(event.pointerId)
    send({ _tag: "Pressed", position })
  }
  const move = (event: PointerEvent) => {
    if (event.pointerId !== pointer) {
      return
    }
    const x = event.clientX - startX
    const y = event.clientY - startY
    if (!moved && Math.hypot(x, y) < AppConfig.colorSteps.dragSlop) {
      return
    }
    moved = true
    send({ _tag: "Dragged", x, y, over: positionAt(event.clientX, event.clientY) })
  }
  const up = (event: PointerEvent) => {
    if (event.pointerId !== pointer) {
      return
    }
    pointer = null
    send({ _tag: "Released", over: moved ? positionAt(event.clientX, event.clientY) : null, moved })
  }
  const cancel = (event: PointerEvent) => {
    if (event.pointerId !== pointer) {
      return
    }
    pointer = null
    send({ _tag: "Released", over: null, moved: true })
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

export const TrackTileDrag = Mount.makeStream(
  "TrackTileDrag",
  { args: { board: Schema.String } },
  (node: HTMLElement) =>
    Stream.callback<TileGesture>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => attachTileDrag(node, (gesture) => Queue.offerUnsafe(queue, gesture))),
        (detach) => Effect.sync(detach)
      )
    )
)
