import { Mount } from "@effect/ui"
import { Effect, Queue, Schema, Stream } from "effect"
import { AppConfig } from "../../config.ts"

export interface PanelDrop {
  readonly panel: number
  readonly slot: number | null
}

const slotAt = (x: number, y: number): number | null => {
  const value = document.elementFromPoint(x, y)?.closest("[data-slot]")?.getAttribute("data-slot")
  return value === null || value === undefined ? null : Number(value)
}

const cardAt = (x: number, y: number): HTMLElement | null =>
  document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-card]") ?? null

const swallowClick = (event: MouseEvent) => {
  event.stopPropagation()
  event.preventDefault()
}

const attachPanelDrag = (node: HTMLElement, send: (drop: PanelDrop) => void): (() => void) => {
  let pointer: number | null = null
  let card: HTMLElement | null = null
  let panel = 0
  let startX = 0
  let startY = 0
  let moved = false
  const reset = () => {
    if (card !== null) {
      card.style.transform = ""
      card.style.zIndex = ""
      card.style.transition = ""
      card.style.pointerEvents = ""
    }
    card = null
    pointer = null
  }
  const down = (event: PointerEvent) => {
    if (pointer !== null || (event.pointerType === "mouse" && event.button !== 0)) {
      return
    }
    const target = cardAt(event.clientX, event.clientY)
    if (target === null || !node.contains(target)) {
      return
    }
    pointer = event.pointerId
    card = target
    panel = Number(target.getAttribute("data-card"))
    startX = event.clientX
    startY = event.clientY
    moved = false
  }
  const move = (event: PointerEvent) => {
    if (event.pointerId !== pointer || card === null) {
      return
    }
    const x = event.clientX - startX
    const y = event.clientY - startY
    if (!moved && Math.hypot(x, y) < AppConfig.storyStrips.dragSlop) {
      return
    }
    if (!moved) {
      moved = true
      node.setPointerCapture?.(event.pointerId)
      card.style.zIndex = "30"
      card.style.transition = "none"
      card.style.pointerEvents = "none"
    }
    event.preventDefault()
    card.style.transform = `translate(${x}px, ${y}px) scale(1.06) rotate(-2deg)`
  }
  const up = (event: PointerEvent) => {
    if (event.pointerId !== pointer) {
      return
    }
    if (moved) {
      const slot = slotAt(event.clientX, event.clientY)
      node.addEventListener("click", swallowClick, { capture: true, once: true })
      setTimeout(() => node.removeEventListener("click", swallowClick, { capture: true }), 0)
      reset()
      send({ panel, slot })
      return
    }
    reset()
  }
  const cancel = (event: PointerEvent) => {
    if (event.pointerId === pointer) {
      reset()
    }
  }
  node.addEventListener("pointerdown", down)
  node.addEventListener("pointermove", move)
  node.addEventListener("pointerup", up)
  node.addEventListener("pointercancel", cancel)
  return () => {
    reset()
    node.removeEventListener("pointerdown", down)
    node.removeEventListener("pointermove", move)
    node.removeEventListener("pointerup", up)
    node.removeEventListener("pointercancel", cancel)
  }
}

export const TrackPanelDrag = Mount.makeStream(
  "TrackPanelDrag",
  { args: { round: Schema.String } },
  (node: HTMLElement) =>
    Stream.callback<PanelDrop>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => attachPanelDrag(node, (drop) => Queue.offerUnsafe(queue, drop))),
        (detach) => Effect.sync(detach)
      )
    )
)
