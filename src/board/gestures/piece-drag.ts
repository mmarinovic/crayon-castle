import { Mount } from "@effect/ui"
import { Effect, Queue, Schema, Stream } from "effect"
import { AppConfig } from "../../config.ts"

export type PieceGesture =
  | { readonly _tag: "Pressed"; readonly id: number; readonly x: number; readonly y: number }
  | { readonly _tag: "Dragged"; readonly x: number; readonly y: number }
  | { readonly _tag: "Released"; readonly x: number; readonly y: number; readonly moved: boolean }

const pieceAt = (x: number, y: number): number | null => {
  const element = document.elementFromPoint(x, y)?.closest("[data-piece]")
  const value = element?.getAttribute("data-piece")
  return value === null || value === undefined ? null : Number(value)
}

const attachPieceDrag = (node: SVGSVGElement, send: (gesture: PieceGesture) => void): (() => void) => {
  let pointer: number | null = null
  let startX = 0
  let startY = 0
  let moved = false
  const toScene = (event: PointerEvent) => {
    const matrix = node.getScreenCTM()
    if (matrix === null) {
      return { x: 0, y: 0 }
    }
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    return { x: point.x, y: point.y }
  }
  const down = (event: PointerEvent) => {
    if (pointer !== null || (event.pointerType === "mouse" && event.button !== 0)) {
      return
    }
    const id = pieceAt(event.clientX, event.clientY)
    if (id === null) {
      return
    }
    event.preventDefault()
    pointer = event.pointerId
    startX = event.clientX
    startY = event.clientY
    moved = false
    node.setPointerCapture?.(event.pointerId)
    send({ _tag: "Pressed", id, ...toScene(event) })
  }
  const move = (event: PointerEvent) => {
    if (event.pointerId !== pointer) {
      return
    }
    if (!moved && Math.hypot(event.clientX - startX, event.clientY - startY) < AppConfig.shapeMosaic.dragSlop) {
      return
    }
    moved = true
    send({ _tag: "Dragged", ...toScene(event) })
  }
  const up = (event: PointerEvent) => {
    if (event.pointerId !== pointer) {
      return
    }
    pointer = null
    send({ _tag: "Released", ...toScene(event), moved })
  }
  const cancel = (event: PointerEvent) => {
    if (event.pointerId !== pointer) {
      return
    }
    pointer = null
    send({ _tag: "Released", ...toScene(event), moved: true })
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

export const TrackMosaicDrag = Mount.makeStream(
  "TrackMosaicDrag",
  { args: { board: Schema.String } },
  (node: SVGSVGElement) =>
    Stream.callback<PieceGesture>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => attachPieceDrag(node, (gesture) => Queue.offerUnsafe(queue, gesture))),
        (detach) => Effect.sync(detach)
      )
    )
)
