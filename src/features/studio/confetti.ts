import { AppConfig } from "../../config.ts"
import { CelebrationColors } from "../../constants/brand.ts"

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

export const confetti = (): void => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return
  }
  const canvas = document.createElement("canvas")
  const context = canvas.getContext("2d")
  if (!context) {
    return
  }
  const ratio = Math.min(2, devicePixelRatio || 1)
  canvas.className = "fixed inset-0 z-100 w-screen h-screen pointer-events-none print:hidden"
  canvas.width = innerWidth * ratio
  canvas.height = innerHeight * ratio
  context.scale(ratio, ratio)
  document.body.append(canvas)

  const pieces = Array.from({ length: AppConfig.confetti.pieces }, launch)
  const started = performance.now()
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
      requestAnimationFrame(frame)
    } else {
      canvas.remove()
    }
  }
  requestAnimationFrame(frame)
}
