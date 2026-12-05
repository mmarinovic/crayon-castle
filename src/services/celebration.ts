import { Context, Duration, Effect, Layer } from "effect"
import type { Scope } from "effect"
import { AppConfig } from "../config.ts"
import { CelebrationColors, Ink, RainbowColors } from "../constants/brand.ts"
import { CanvasContextUnavailable } from "../domain/errors.ts"
import { reducedMotion } from "../platform/motion.ts"

interface Piece {
  x: number
  y: number
  vx: number
  vy: number
  spin: number
  readonly width: number
  readonly height: number
  readonly turn: number
  readonly color: string
}

const launch = (): Piece => ({
  x: innerWidth / 2 + (Math.random() - 0.5) * innerWidth * 0.3,
  y: innerHeight * 0.55,
  vx: (Math.random() - 0.5) * 14,
  vy: -8 - Math.random() * 12,
  spin: Math.random() * Math.PI,
  width: 6 + Math.random() * 7,
  height: 4 + Math.random() * 5,
  turn: (Math.random() - 0.5) * 0.4,
  color: CelebrationColors[Math.floor(Math.random() * CelebrationColors.length)] ?? CelebrationColors[0]
})

interface Stage {
  readonly canvas: HTMLCanvasElement
  readonly context: CanvasRenderingContext2D
}

const openStage: Effect.Effect<Stage, CanvasContextUnavailable, Scope.Scope> = Effect.acquireRelease(
  Effect.suspend(() => {
    const canvas = document.createElement("canvas")
    const context = canvas.getContext("2d")
    if (!context) {
      return Effect.fail(new CanvasContextUnavailable())
    }
    const ratio = Math.min(2, devicePixelRatio || 1)
    canvas.className = "fixed inset-0 z-100 w-screen h-screen pointer-events-none print:hidden"
    canvas.width = innerWidth * ratio
    canvas.height = innerHeight * ratio
    context.scale(ratio, ratio)
    document.body.append(canvas)
    return Effect.succeed({ canvas, context })
  }),
  (stage) => Effect.sync(() => stage.canvas.remove())
)

const drawConfetti = ({ context }: Stage): Effect.Effect<void> =>
  Effect.callback<void>((resume) => {
    const pieces = Array.from({ length: AppConfig.confetti.pieces }, launch)
    const started = performance.now()
    let handle = 0
    const frame = (now: number) => {
      const elapsed = now - started
      context.clearRect(0, 0, innerWidth, innerHeight)
      context.globalAlpha = Math.max(0, 1 - elapsed / AppConfig.confetti.durationMs)
      for (const piece of pieces) {
        piece.vy += 0.35
        piece.vx *= 0.99
        piece.x += piece.vx
        piece.y += piece.vy
        piece.spin += piece.turn
        context.save()
        context.translate(piece.x, piece.y)
        context.rotate(piece.spin)
        context.fillStyle = piece.color
        context.fillRect(-piece.width / 2, -piece.height / 2, piece.width, piece.height)
        context.restore()
      }
      if (elapsed < AppConfig.confetti.durationMs) {
        handle = requestAnimationFrame(frame)
      } else {
        resume(Effect.void)
      }
    }
    handle = requestAnimationFrame(frame)
    return Effect.sync(() => cancelAnimationFrame(handle))
  })

const confettiShow: Effect.Effect<void> = Effect.suspend(() =>
  reducedMotion()
    ? Effect.void
    : Effect.scoped(openStage.pipe(Effect.flatMap(drawConfetti))).pipe(
        Effect.catchTag("CanvasContextUnavailable", () => Effect.void)
      )
)

const StarPath = "M0-10l2.4 5.6 6.1.5-4.6 4 1.4 6-5.3-3.2-5.3 3.2 1.4-6-4.6-4 6.1-.5z"
const SvgNs = "http://www.w3.org/2000/svg"

const svgElement = (name: string, attributes: Record<string, string>): SVGElement => {
  const element = document.createElementNS(SvgNs, name)
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, value)
  }
  return element
}

const rainbow = (): ReadonlyArray<SVGElement> =>
  RainbowColors.map((color, index) => {
    const radius = 44 - index * 4
    return svgElement("path", {
      class:
        "fill-none stroke-[3.6] [stroke-linecap:round] [stroke-dasharray:1] [stroke-dashoffset:1] [animation:reveal-arc_0.9s_ease-out_both,reveal-fade_0.6s_ease-in_forwards]",
      d: `M ${50 - radius} 78 A ${radius} ${radius} 0 0 1 ${50 + radius} 78`,
      stroke: color,
      pathLength: "1",
      style: `animation-delay: ${index * 90}ms, ${AppConfig.reveal.durationMs - 700}ms`
    })
  })

const star = (): SVGElement => {
  const group = svgElement("g", {
    transform: `translate(${(6 + Math.random() * 88).toFixed(1)} ${(6 + Math.random() * 88).toFixed(1)}) scale(${(0.35 + Math.random() * 0.4).toFixed(2)})`
  })
  group.append(
    svgElement("path", {
      class:
        "stroke-[1.4] [stroke-linejoin:round] [transform-box:fill-box] origin-center opacity-0 animate-reveal-star",
      d: StarPath,
      fill: CelebrationColors[Math.floor(Math.random() * CelebrationColors.length)] ?? CelebrationColors[0],
      stroke: Ink,
      style: `animation-delay: ${Math.round(250 + Math.random() * 1300)}ms`
    })
  )
  return group
}

const revealLayer = (target: Element): HTMLDivElement => {
  const box = target.getBoundingClientRect()
  const layer = document.createElement("div")
  layer.className = "fixed z-99 overflow-hidden rounded-3xl pointer-events-none"
  Object.assign(layer.style, {
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`
  })
  const shine = document.createElement("div")
  shine.className =
    "absolute -inset-1/2 bg-[linear-gradient(115deg,transparent_42%,rgb(255_255_255/0.8)_50%,transparent_58%)] animate-reveal-shine"
  const art = svgElement("svg", { class: "absolute inset-0 size-full", viewBox: "0 0 100 100", "aria-hidden": "true" })
  art.append(...rainbow(), ...Array.from({ length: AppConfig.reveal.stars }, star))
  layer.append(shine, art)
  return layer
}

const revealShow = (target: Element | null): Effect.Effect<void> =>
  Effect.suspend(() =>
    target === null || reducedMotion()
      ? Effect.void
      : Effect.scoped(
          Effect.acquireRelease(
            Effect.sync(() => {
              const layer = revealLayer(target)
              document.body.append(layer)
              return layer
            }),
            (layer) => Effect.sync(() => layer.remove())
          ).pipe(Effect.andThen(Effect.sleep(Duration.millis(AppConfig.reveal.durationMs))))
        )
  )

export class Celebration extends Context.Service<
  Celebration,
  {
    readonly confetti: Effect.Effect<void>
    reveal(target: Element | null): Effect.Effect<void>
  }
>()("feedback/Celebration") {
  static readonly layerBrowser = Layer.effect(
    Celebration,
    Effect.gen(function* () {
      const scope = yield* Effect.scope
      return Celebration.of({
        confetti: confettiShow.pipe(Effect.forkIn(scope), Effect.asVoid),
        reveal: (target) => revealShow(target).pipe(Effect.forkIn(scope), Effect.asVoid)
      })
    })
  )
}
