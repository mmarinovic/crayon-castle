import { Mount } from "@effect/ui"
import { Effect, Queue, Schema, Stream } from "effect"

export type StageGesture =
  | { readonly _tag: "Pressed"; readonly x: number; readonly y: number }
  | { readonly _tag: "Dragged"; readonly x: number; readonly y: number }
  | { readonly _tag: "Released" }

const attachStageDrag = (node: HTMLElement, send: (gesture: StageGesture) => void): (() => void) => {
  let pointer: number | null = null
  let frame: number | null = null
  let pending: { readonly x: number; readonly y: number } | null = null
  const toStage = (event: PointerEvent): { readonly x: number; readonly y: number } | null => {
    const svg = node.querySelector("svg")
    const matrix = svg?.getScreenCTM()
    if (svg === null || svg === undefined || matrix === null || matrix === undefined) {
      return null
    }
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    return { x: point.x, y: point.y }
  }
  const flush = () => {
    frame = null
    if (pending !== null) {
      send({ _tag: "Dragged", ...pending })
      pending = null
    }
  }
  const down = (event: PointerEvent) => {
    if (pointer !== null || (event.pointerType === "mouse" && event.button !== 0)) {
      return
    }
    if (document.elementFromPoint(event.clientX, event.clientY)?.closest("button") ? true : false) {
      return
    }
    const point = toStage(event)
    if (point === null) {
      return
    }
    event.preventDefault()
    pointer = event.pointerId
    node.setPointerCapture?.(event.pointerId)
    send({ _tag: "Pressed", ...point })
  }
  const move = (event: PointerEvent) => {
    if (event.pointerId !== pointer) {
      return
    }
    pending = toStage(event)
    if (frame === null) {
      frame = requestAnimationFrame(flush)
    }
  }
  const up = (event: PointerEvent) => {
    if (event.pointerId !== pointer) {
      return
    }
    pointer = null
    if (frame !== null) {
      cancelAnimationFrame(frame)
      flush()
    }
    send({ _tag: "Released" })
  }
  node.addEventListener("pointerdown", down)
  node.addEventListener("pointermove", move)
  node.addEventListener("pointerup", up)
  node.addEventListener("pointercancel", up)
  return () => {
    if (frame !== null) {
      cancelAnimationFrame(frame)
    }
    node.removeEventListener("pointerdown", down)
    node.removeEventListener("pointermove", move)
    node.removeEventListener("pointerup", up)
    node.removeEventListener("pointercancel", up)
  }
}

export const TrackStageDrag = Mount.makeStream(
  "TrackShadowStageDrag",
  { args: { layout: Schema.String } },
  (node: HTMLElement) =>
    Stream.callback<StageGesture>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => attachStageDrag(node, (gesture) => Queue.offerUnsafe(queue, gesture))),
        (detach) => Effect.sync(detach)
      )
    )
)
