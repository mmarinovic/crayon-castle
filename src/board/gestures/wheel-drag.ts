import { Mount } from "@effect/ui"
import { Effect, Queue, Stream } from "effect"
import { AppConfig } from "../../config.ts"
import { reducedMotion } from "../../platform/motion.ts"
import { clamp } from "../../engine/geometry.ts"

export interface DropReport {
  readonly item: string
  readonly target: string | null
}

interface Grab {
  readonly element: HTMLElement
  readonly id: string
  readonly pointer: number
  readonly startX: number
  readonly startY: number
  moved: boolean
  over: Element | null
}

const zoneAt = (host: HTMLElement, grab: Grab, x: number, y: number): Element | null => {
  for (const candidate of document.elementsFromPoint(x, y)) {
    const zone = candidate.closest("[data-drop-id]")
    if (zone !== null && host.contains(zone) && !grab.element.contains(zone)) {
      return zone
    }
  }
  return null
}

const swallow = (event: Event): void => {
  event.stopPropagation()
  event.preventDefault()
}

const swallowNextClick = (): void => {
  window.addEventListener("click", swallow, { capture: true, once: true })
  setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 400)
}

const floatHome = (element: HTMLElement, dx: number, dy: number): void => {
  const clear = () => {
    element.style.transform = ""
    element.style.zIndex = ""
    element.style.position = ""
    element.style.transition = ""
  }
  if (reducedMotion() || !element.isConnected) {
    clear()
    return
  }
  const animation = element.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scale(1.12)` },
      { transform: "translate(0, 0) scale(1) rotate(-7deg)", offset: 0.62 },
      { transform: "rotate(5deg)", offset: 0.78 },
      { transform: "rotate(-2deg)", offset: 0.9 },
      { transform: "none" }
    ],
    { duration: AppConfig.colorWheel.drag.returnMs, easing: "ease-out" }
  )
  element.style.transform = ""
  animation.addEventListener("finish", clear)
  animation.addEventListener("cancel", clear)
}

const attachDragAndDrop = (host: HTMLElement, onDrop: (report: DropReport) => void): (() => void) => {
  const config = AppConfig.colorWheel.drag
  let grab: Grab | null = null

  const mark = (zone: Element | null) => {
    if (grab === null || grab.over === zone) {
      return
    }
    grab.over?.removeAttribute("data-drop-over")
    zone?.setAttribute("data-drop-over", "")
    grab.over = zone
  }

  const down = (event: PointerEvent) => {
    if (grab !== null || (event.pointerType === "mouse" && event.button !== 0)) {
      return
    }
    const element = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-drag-id]")
    const id = element?.dataset["dragId"]
    if (element === null || element === undefined || id === undefined || !host.contains(element)) {
      return
    }
    grab = {
      element,
      id,
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      over: null
    }
    element.setPointerCapture(event.pointerId)
  }

  const move = (event: PointerEvent) => {
    if (grab === null || event.pointerId !== grab.pointer) {
      return
    }
    const dx = event.clientX - grab.startX
    const dy = event.clientY - grab.startY
    if (!grab.moved && Math.hypot(dx, dy) < config.slop) {
      return
    }
    if (!grab.moved) {
      grab.moved = true
      grab.element.setAttribute("data-dragging", "")
      if (getComputedStyle(grab.element).position === "static") {
        grab.element.style.position = "relative"
      }
      grab.element.style.zIndex = "60"
      grab.element.style.transition = "none"
    }
    event.preventDefault()
    grab.element.style.transform = `translate(${dx}px, ${dy}px) scale(1.12) rotate(${clamp(dx / 30, -8, 8)}deg)`
    mark(zoneAt(host, grab, event.clientX, event.clientY))
  }

  const finish = (event: PointerEvent, dropped: boolean) => {
    if (grab === null || event.pointerId !== grab.pointer) {
      return
    }
    const current = grab
    grab = null
    current.over?.removeAttribute("data-drop-over")
    current.element.removeAttribute("data-dragging")
    if (!current.moved) {
      return
    }
    swallowNextClick()
    const dx = event.clientX - current.startX
    const dy = event.clientY - current.startY
    const zone = dropped ? zoneAt(host, current, event.clientX, event.clientY) : null
    const target = zone?.getAttribute("data-drop-id") ?? null
    if (target !== null) {
      onDrop({ item: current.id, target })
    }
    setTimeout(
      () => {
        if (current.element.isConnected && current.element.dataset["dragId"] === current.id) {
          floatHome(current.element, dx, dy)
        }
      },
      target === null ? 0 : config.settleMs
    )
  }

  const up = (event: PointerEvent) => finish(event, true)
  const cancel = (event: PointerEvent) => finish(event, false)

  host.addEventListener("pointerdown", down)
  host.addEventListener("pointermove", move)
  host.addEventListener("pointerup", up)
  host.addEventListener("pointercancel", cancel)
  return () => {
    host.removeEventListener("pointerdown", down)
    host.removeEventListener("pointermove", move)
    host.removeEventListener("pointerup", up)
    host.removeEventListener("pointercancel", cancel)
  }
}

export const TrackDrops = Mount.makeStream("TrackDrops", {}, (node: HTMLElement) =>
  Stream.callback<DropReport>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => attachDragAndDrop(node, (report) => Queue.offerUnsafe(queue, report))),
      (detach) => Effect.sync(detach)
    )
  )
)
