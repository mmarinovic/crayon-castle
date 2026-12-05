import { AppConfig } from "../config.ts"
import { CanvasContextUnavailable } from "../domain/errors.ts"
import { hexToRgba, rgbToHex } from "../engine/color.ts"
import { areaAt, isTappable, nearestArea } from "../engine/color-by-number.ts"
import type { NumberPlan } from "../engine/color-by-number.ts"
import type { LoadedAreas } from "../services/picture-areas.ts"
import { reducedMotion } from "../platform/motion.ts"
import { clamp } from "../engine/geometry.ts"
import { White } from "../constants/basic-colors.ts"

export interface NumberBoardState {
  readonly filled: ReadonlyArray<number>
  readonly picked: number | null
  readonly wrong: { readonly area: number; readonly tries: number } | null
}

const Config = AppConfig.colorByNumber
const Layer = "absolute inset-0 size-full"
const LabelBase =
  "absolute grid place-items-center size-[1.9em] -translate-1/2 rounded-full border-2 border-ink font-display leading-none text-ink pointer-events-none transition-[background-color,scale,opacity] duration-200 motion-reduce:transition-none"
const LabelIdle = `${LabelBase} bg-white`
const LabelPicked = `${LabelBase} bg-sun scale-115 shadow-hard-2`
const LabelFilled = `${LabelBase} bg-white opacity-0 scale-50`

const canvas = (className: string, size: number): HTMLCanvasElement => {
  const element = document.createElement("canvas")
  element.className = className
  element.width = element.height = size
  return element
}

const pixelsByArea = (owner: Int32Array, count: number): ReadonlyArray<Int32Array> => {
  const sizes = new Int32Array(count)
  for (const id of owner) {
    if (id >= 0) {
      sizes[id] = (sizes[id] ?? 0) + 1
    }
  }
  const lists = Array.from(sizes, (size) => new Int32Array(size))
  const cursor = new Int32Array(count)
  owner.forEach((id, i) => {
    const list = lists[id]
    if (list !== undefined) {
      const at = cursor[id] ?? 0
      list[at] = i
      cursor[id] = at + 1
    }
  })
  return lists
}

export class NumberBoard {
  readonly #host: HTMLElement
  readonly #loaded: LoadedAreas
  readonly #plan: NumberPlan
  readonly #pixels: ReadonlyArray<Int32Array>
  readonly #hit: Int32Array
  readonly #paint: HTMLCanvasElement
  readonly #paintImage: ImageData
  readonly #hint: HTMLCanvasElement
  readonly #art: HTMLImageElement
  readonly #labels: Map<number, HTMLElement>
  readonly #glow: Animation | null
  #state: NumberBoardState = { filled: [], picked: null, wrong: null }
  #pressAt: { readonly x: number; readonly y: number } | null = null

  constructor(host: HTMLElement, loaded: LoadedAreas, plan: NumberPlan, onTap: (area: number) => void) {
    const { layout } = loaded
    const size = layout.size
    this.#host = host
    this.#loaded = loaded
    this.#plan = plan
    this.#pixels = pixelsByArea(
      nearestArea(layout.labels, size, () => true),
      layout.count
    )
    this.#hit = nearestArea(layout.labels, size, (id) => plan.numbers[id] !== null)
    this.#paint = canvas(Layer, size)
    this.#hint = canvas(`${Layer} pointer-events-none`, size)
    this.#paintImage = new ImageData(size, size)
    this.#art = document.createElement("img")
    this.#art.className = `${Layer} pointer-events-none mix-blend-multiply select-none [-webkit-user-drag:none]`
    this.#art.alt = ""
    this.#art.src = loaded.picture.art
    const labels = document.createElement("div")
    labels.className = `${Layer} pointer-events-none`
    this.#labels = new Map()
    plan.numbers.forEach((number, id) => {
      const point = layout.points[id]
      const radius = layout.radii[id]
      if (number === null || point === undefined || radius === undefined) {
        return
      }
      const label = document.createElement("span")
      label.className = LabelIdle
      label.textContent = String(number + 1)
      label.style.left = `${(point.x / size) * 100}%`
      label.style.top = `${(point.y / size) * 100}%`
      const font = clamp((radius / size) * 100 * Config.labelScale, Config.labelMin, Config.labelMax)
      label.style.fontSize = `${font}cqw`
      labels.append(label)
      this.#labels.set(id, label)
    })
    this.#glow = reducedMotion()
      ? null
      : this.#hint.animate([{ opacity: 0.45 }, { opacity: 1 }], {
          duration: 900,
          iterations: Number.POSITIVE_INFINITY,
          direction: "alternate",
          easing: "ease-in-out"
        })
    host.replaceChildren(this.#paint, this.#hint, this.#art, labels)
    this.#prefill()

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
      const area = this.#areaAtClient(event.clientX, event.clientY)
      if (area >= 0) {
        onTap(area)
      }
    }
  }

  get numberedCount(): number {
    return this.#labels.size
  }

  update(state: NumberBoardState): void {
    const before = this.#state
    this.#state = state
    const already = new Set(before.filled)
    const fresh = state.filled.filter((id) => !already.has(id) && this.#plan.numbers[id] !== null)
    for (const id of fresh) {
      this.#fill(id, this.#colorOf(id))
    }
    if (fresh.length > 0) {
      this.#paint.getContext("2d")?.putImageData(this.#paintImage, 0, 0)
    }
    const filled = new Set(state.filled)
    for (const [id, label] of this.#labels) {
      label.className = filled.has(id) ? LabelFilled : this.#plan.numbers[id] === state.picked ? LabelPicked : LabelIdle
    }
    this.#drawHint(state.picked, filled)
    if (before.filled.length > 0 || state.filled.length <= 1) {
      for (const id of fresh) {
        this.#pop(id)
      }
    }
    const wrong = state.wrong
    if (wrong !== null && (before.wrong?.tries ?? 0) !== wrong.tries) {
      this.#wiggle(wrong.area)
    }
  }

  compose(size: number): Promise<string> {
    const out = document.createElement("canvas")
    out.width = out.height = size
    const context = out.getContext("2d")
    if (!context) {
      return Promise.reject(new CanvasContextUnavailable())
    }
    return this.#art.decode().then(() => {
      context.fillStyle = White
      context.fillRect(0, 0, size, size)
      context.drawImage(this.#paint, 0, 0, size, size)
      context.globalCompositeOperation = "multiply"
      context.drawImage(this.#art, 0, 0, size, size)
      return out.toDataURL(AppConfig.gallery.imageType, AppConfig.gallery.imageQuality)
    })
  }

  destroy(): void {
    this.#glow?.cancel()
    this.#host.onpointerdown = null
    this.#host.onpointerup = null
    this.#host.onpointercancel = null
    this.#host.replaceChildren()
  }

  #colorOf(id: number): string {
    const number = this.#plan.numbers[id]
    const numbered = number === null || number === undefined ? undefined : this.#plan.palette[number]
    if (numbered !== undefined) {
      return numbered
    }
    const own = this.#loaded.colors[id]
    return own === undefined ? White : rgbToHex(own)
  }

  #prefill(): void {
    const { layout, colors } = this.#loaded
    this.#plan.numbers.forEach((number, id) => {
      const color = colors[id]
      const area = { pixels: layout.pixels[id] ?? 0, radius: layout.radii[id] ?? 0 }
      if (number === null && color !== undefined && !isTappable(area, Config)) {
        this.#fill(id, rgbToHex(color))
      }
    })
    this.#paint.getContext("2d")?.putImageData(this.#paintImage, 0, 0)
  }

  #fill(id: number, hex: string): void {
    const color = hexToRgba(hex)
    const data = this.#paintImage.data
    for (const i of this.#pixels[id] ?? []) {
      const j = i * 4
      data[j] = color.r
      data[j + 1] = color.g
      data[j + 2] = color.b
      data[j + 3] = 255
    }
  }

  #drawHint(picked: number | null, filled: ReadonlySet<number>): void {
    const context = this.#hint.getContext("2d")
    if (!context) {
      return
    }
    const size = this.#loaded.layout.size
    if (picked === null) {
      context.clearRect(0, 0, size, size)
      return
    }
    const image = new ImageData(size, size)
    const color = hexToRgba(this.#plan.palette[picked] ?? White)
    const alpha = Math.round(255 * Config.hintAlpha)
    this.#plan.numbers.forEach((number, id) => {
      if (number !== picked || filled.has(id)) {
        return
      }
      for (const i of this.#pixels[id] ?? []) {
        const j = i * 4
        image.data[j] = color.r
        image.data[j + 1] = color.g
        image.data[j + 2] = color.b
        image.data[j + 3] = alpha
      }
    })
    context.putImageData(image, 0, 0)
  }

  #pop(id: number): void {
    const label = this.#labels.get(id)
    if (!label || reducedMotion()) {
      return
    }
    const burst = document.createElement("span")
    burst.className = "absolute size-[3em] -translate-1/2 rounded-full border-4 pointer-events-none"
    burst.style.left = label.style.left
    burst.style.top = label.style.top
    burst.style.fontSize = label.style.fontSize
    burst.style.borderColor = this.#colorOf(id)
    label.parentElement?.append(burst)
    burst
      .animate(
        [
          { scale: "0.3", opacity: 1 },
          { scale: "1.6", opacity: 0 }
        ],
        { duration: Config.popMs, easing: "cubic-bezier(.2,.8,.3,1)" }
      )
      .finished.then(
        () => burst.remove(),
        () => burst.remove()
      )
    this.#paint.animate([{ filter: "brightness(1.18)" }, { filter: "brightness(1)" }], { duration: Config.popMs })
  }

  #wiggle(id: number): void {
    const label = this.#labels.get(id)
    if (!label || reducedMotion()) {
      return
    }
    label.animate(
      [
        { rotate: "0deg" },
        { rotate: "-14deg" },
        { rotate: "12deg" },
        { rotate: "-8deg" },
        { rotate: "5deg" },
        { rotate: "0deg" }
      ],
      { duration: Config.wiggleMs, easing: "ease-in-out" }
    )
  }

  #areaAtClient(clientX: number, clientY: number): number {
    const box = this.#host.getBoundingClientRect()
    const { layout } = this.#loaded
    const size = layout.size
    const x = ((clientX - box.left) / box.width) * size
    const y = ((clientY - box.top) / box.height) * size
    if (x < 0 || y < 0 || x >= size || y >= size) {
      return -1
    }
    const label = areaAt(layout, x, y, 0)
    if (label >= 0 && this.#plan.numbers[label] === null) {
      const area = { pixels: layout.pixels[label] ?? 0, radius: layout.radii[label] ?? 0 }
      if (isTappable(area, Config)) {
        return -1
      }
    }
    const scale = size / Math.max(1, box.width)
    const near = areaAt(layout, x, y, Math.round(Config.tapRadius * scale))
    if (near >= 0 && this.#plan.numbers[near] !== null) {
      return near
    }
    return this.#hit[Math.floor(y) * size + Math.floor(x)] ?? -1
  }
}
