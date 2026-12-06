import { AppConfig } from "../config.ts"
import { CelebrationColors, Ink } from "../constants/brand.ts"
import { MysteryGrays } from "../constants/mystery-picture.ts"
import { hexToRgba } from "../engine/color.ts"
import { findAreas, isTappable, nearestArea } from "../engine/color-by-number.ts"
import type { LoadedAreas } from "../services/picture-areas.ts"
import { reducedMotion } from "../platform/motion.ts"

export interface MysteryBoardState {
  readonly revealed: ReadonlyArray<number>
  readonly solved: boolean
}

const Layer = "absolute inset-0 size-full"
const StarPath = "M0-10l2.4 5.6 6.1.5-4.6 4 1.4 6-5.3-3.2-5.3 3.2 1.4-6-4.6-4 6.1-.5z"
const SvgNs = "http://www.w3.org/2000/svg"

const coverPieces = (wall: Uint8Array, side: number, pieces: Int32Array, size: number): Int32Array => {
  const areas = findAreas(wall, side)
  const pieceOf = areas.points.map((point) => {
    const x = Math.min(size - 1, Math.floor((point.x / side) * size))
    const y = Math.min(size - 1, Math.floor((point.y / side) * size))
    return pieces[y * size + x] ?? -1
  })
  const nearest = nearestArea(areas.labels, side, (id) => (pieceOf[id] ?? -1) >= 0)
  return nearest.map((id) => (id < 0 ? -1 : (pieceOf[id] ?? -1)))
}

export class MysteryBoard {
  readonly #host: HTMLElement
  readonly #loaded: LoadedAreas
  readonly #pieces: Int32Array
  readonly #cover: Int32Array
  readonly #canvas: HTMLCanvasElement
  readonly #image: ImageData
  readonly #full: HTMLImageElement
  readonly #effects: HTMLElement
  readonly tappable: ReadonlyArray<number>
  #state: MysteryBoardState = { revealed: [], solved: false }
  #pressAt: { readonly x: number; readonly y: number } | null = null

  constructor(host: HTMLElement, loaded: LoadedAreas, wall: Uint8Array, onTap: (piece: number) => void) {
    const { layout } = loaded
    const size = layout.size
    this.#host = host
    this.#loaded = loaded
    const limits = AppConfig.colorByNumber
    const largest = size * size * AppConfig.mysteryPicture.largestPieceShare
    const sized = Array.from({ length: layout.count }, (_, id) => id).filter((id) =>
      isTappable({ pixels: layout.pixels[id] ?? 0, radius: layout.radii[id] ?? 0 }, limits)
    )
    const small = sized.filter((id) => (layout.pixels[id] ?? 0) <= largest)
    const tappable = new Set<number>(small.length >= AppConfig.mysteryPicture.minReveals ? small : sized)
    this.tappable = [...tappable]
    this.#pieces = nearestArea(layout.labels, size, (id) => tappable.has(id))
    const side = Math.round(Math.sqrt(wall.length))
    this.#cover = coverPieces(wall, side, this.#pieces, size)
    this.#canvas = document.createElement("canvas")
    this.#canvas.className = `${Layer} transition-opacity duration-700 motion-reduce:transition-none`
    this.#canvas.width = this.#canvas.height = side
    this.#image = new ImageData(side, side)
    const grays = MysteryGrays.map(hexToRgba)
    const data = this.#image.data
    this.#cover.forEach((piece, i) => {
      const gray = grays[Math.max(0, piece) % grays.length]
      if (gray === undefined) {
        return
      }
      data[i * 4] = gray.r
      data[i * 4 + 1] = gray.g
      data[i * 4 + 2] = gray.b
      data[i * 4 + 3] = 255
    })
    this.#canvas.getContext("2d")?.putImageData(this.#image, 0, 0)
    this.#full = document.createElement("img")
    this.#full.className = `${Layer} pointer-events-none select-none [-webkit-user-drag:none]`
    this.#full.alt = ""
    this.#full.decoding = "async"
    this.#full.src = loaded.picture.example ?? ""
    this.#effects = document.createElement("div")
    this.#effects.className = `${Layer} pointer-events-none`
    host.replaceChildren(this.#full, this.#canvas, this.#effects)

    host.onpointerdown = (event) => {
      this.#pressAt = { x: event.clientX, y: event.clientY }
    }
    host.onpointercancel = () => {
      this.#pressAt = null
    }
    host.onpointerup = (event) => {
      const start = this.#pressAt
      this.#pressAt = null
      if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) > AppConfig.tapSlop) {
        return
      }
      const piece = this.#pieceAtClient(event.clientX, event.clientY)
      if (piece >= 0) {
        onTap(piece)
      }
    }
  }

  update(state: MysteryBoardState): void {
    const before = this.#state
    this.#state = state
    const known = new Set(before.revealed)
    const fresh = state.revealed.filter((piece) => !known.has(piece))
    if (fresh.length > 0) {
      const reveal = new Set(fresh)
      const data = this.#image.data
      this.#cover.forEach((piece, i) => {
        if (reveal.has(piece)) {
          data[i * 4 + 3] = 0
        }
      })
      this.#canvas.getContext("2d")?.putImageData(this.#image, 0, 0)
      if (before.revealed.length > 0 || state.revealed.length === 1) {
        for (const piece of fresh) {
          this.#sparkle(piece)
        }
      }
    }
    if (state.solved && !before.solved) {
      this.#revealAll()
    }
  }

  destroy(): void {
    this.#host.onpointerdown = null
    this.#host.onpointerup = null
    this.#host.onpointercancel = null
    this.#host.replaceChildren()
  }

  #revealAll(): void {
    const duration = reducedMotion() ? 0 : AppConfig.mysteryPicture.revealMs
    this.#canvas.style.opacity = "0"
    if (duration > 0) {
      this.#full.animate([{ scale: "1.04" }, { scale: "1" }], { duration, easing: "ease-out" })
    }
  }

  #sparkle(piece: number): void {
    if (reducedMotion()) {
      return
    }
    const { layout } = this.#loaded
    const point = layout.points[piece]
    if (!point) {
      return
    }
    const left = (point.x / layout.size) * 100
    const top = (point.y / layout.size) * 100
    const count = 6
    for (let k = 0; k < count; k++) {
      const angle = (k / count) * Math.PI * 2 + Math.random() * 0.5
      const distance = 7 + Math.random() * 5
      const svg = document.createElementNS(SvgNs, "svg")
      svg.setAttribute("viewBox", "-12 -12 24 24")
      svg.setAttribute("class", "absolute size-[6%] -translate-1/2")
      svg.style.left = `${left}%`
      svg.style.top = `${top}%`
      const star = document.createElementNS(SvgNs, "path")
      star.setAttribute("d", StarPath)
      star.setAttribute("fill", CelebrationColors[k % CelebrationColors.length] ?? CelebrationColors[0])
      star.setAttribute("stroke", Ink)
      star.setAttribute("stroke-width", "1.4")
      star.setAttribute("stroke-linejoin", "round")
      svg.append(star)
      this.#effects.append(svg)
      svg
        .animate(
          [
            { transform: "translate(0, 0) scale(0.2) rotate(0deg)", opacity: 1 },
            {
              transform: `translate(${Math.cos(angle) * distance * 18}%, ${Math.sin(angle) * distance * 18}%) scale(1) rotate(160deg)`,
              opacity: 0
            }
          ],
          { duration: AppConfig.mysteryPicture.sparkleMs, easing: "cubic-bezier(.2,.8,.3,1)" }
        )
        .finished.then(
          () => svg.remove(),
          () => svg.remove()
        )
    }
  }

  #pieceAtClient(clientX: number, clientY: number): number {
    const box = this.#host.getBoundingClientRect()
    const size = this.#loaded.layout.size
    const x = Math.floor(((clientX - box.left) / box.width) * size)
    const y = Math.floor(((clientY - box.top) / box.height) * size)
    if (x < 0 || y < 0 || x >= size || y >= size) {
      return -1
    }
    return this.#pieces[y * size + x] ?? -1
  }
}
