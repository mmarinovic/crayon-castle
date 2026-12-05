import { Mount } from "@effect/ui"
import { Effect, Queue, Schema, Stream } from "effect"

const swallow = (event: Event): void => {
  event.stopPropagation()
  event.preventDefault()
}

const swallowNextClick = (): void => {
  window.addEventListener("click", swallow, { capture: true, once: true })
  setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 400)
}

const attachSpin = (
  node: HTMLElement,
  options: { readonly slop: number; readonly degrees: number; readonly onTurns: (turns: number) => void }
): (() => void) => {
  let turns = 0
  let grab: { readonly pointer: number; readonly startX: number; moved: boolean; dx: number } | null = null
  const rest = () => node.style.setProperty("--spin", `${turns * -90}deg`)
  const down = (event: PointerEvent) => {
    if (event.button !== 0 || grab !== null) {
      return
    }
    grab = { pointer: event.pointerId, startX: event.clientX, moved: false, dx: 0 }
  }
  const move = (event: PointerEvent) => {
    if (grab === null || event.pointerId !== grab.pointer) {
      return
    }
    grab.dx = event.clientX - grab.startX
    if (!grab.moved && Math.abs(grab.dx) > options.slop) {
      grab.moved = true
      node.setAttribute("data-dragging", "")
    }
    if (grab.moved) {
      node.style.setProperty("--spin", `${turns * -90 + grab.dx * options.degrees}deg`)
    }
  }
  const up = (event: PointerEvent) => {
    if (grab === null || event.pointerId !== grab.pointer) {
      return
    }
    const finished = grab
    grab = null
    if (!finished.moved) {
      return
    }
    node.removeAttribute("data-dragging")
    swallowNextClick()
    const delta = -Math.round((finished.dx * options.degrees) / 90)
    turns += delta
    rest()
    if (delta !== 0) {
      options.onTurns(turns)
    }
  }
  rest()
  node.addEventListener("pointerdown", down)
  window.addEventListener("pointermove", move)
  window.addEventListener("pointerup", up)
  window.addEventListener("pointercancel", up)
  return () => {
    node.removeEventListener("pointerdown", down)
    window.removeEventListener("pointermove", move)
    window.removeEventListener("pointerup", up)
    window.removeEventListener("pointercancel", up)
  }
}

export const SpinTable = Mount.makeStream(
  "SpinTable",
  { args: { slop: Schema.Number, degrees: Schema.Number } },
  (node: HTMLElement, { slop, degrees }) =>
    Stream.callback<number>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => attachSpin(node, { slop, degrees, onTurns: (turns) => Queue.offerUnsafe(queue, turns) })),
        (detach) => Effect.sync(detach)
      )
    )
)
