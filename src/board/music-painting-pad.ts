import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import { context2d } from "./canvas-context.ts"
import {
  BarLine,
  BeatLine,
  DegreeTints,
  instrumentColor,
  LaneLabel,
  LaneTints,
  MusicPaper,
  NoteGlow,
  PaintGloss,
  SweepColor,
  TonicLine
} from "../constants/music-painting.ts"
import { canvasResolution, curvesThrough, fitAspect } from "../engine/magic-brushes.ts"
import {
  beatLength,
  columnsCrossed,
  laneCount,
  laneSemitones,
  loopLength,
  notesInColumn,
  scaleLanes,
  scoreFromMarks,
  stepForY,
  sweepAt
} from "../engine/music-painting.ts"
import type { InstrumentId, Mark, Note, ScaleId, Tempo } from "../engine/music-painting.ts"
import type { Point } from "../engine/geometry.ts"
import { reducedMotion } from "../platform/motion.ts"
import { clamp } from "../engine/geometry.ts"

export interface MusicSettings {
  readonly instrument: InstrumentId
  readonly tempo: Tempo
  readonly playing: boolean
  readonly sound: boolean
}

export interface MusicLayout {
  readonly scale: ScaleId
  readonly columns: number
  readonly song: string | null
}

export interface MusicPadState {
  readonly marks: number
  readonly song: string | null
}

export interface MusicPadOptions {
  readonly host: HTMLElement
  readonly settings: MusicSettings
  readonly onChange: (state: MusicPadState) => void
  readonly onNote: (instrument: InstrumentId, semitones: number, soft: boolean) => void
}

type Ctx = CanvasRenderingContext2D

interface Glow {
  readonly x: number
  readonly y: number
  readonly color: string
  readonly size: number
  readonly born: number
}

interface Snapshot {
  readonly marks: ReadonlyArray<Mark>
  readonly layout: MusicLayout
}

const config = AppConfig.musicPainting

const FreeLayout: MusicLayout = { scale: "pentatonic", columns: config.columns, song: null }

const historyLimit = 60

interface MusicSurfaces {
  readonly lanes: HTMLCanvasElement
  readonly ink: HTMLCanvasElement
  readonly fx: HTMLCanvasElement
  readonly lanesCtx: Ctx
  readonly inkCtx: Ctx
  readonly fxCtx: Ctx
}

const makeCanvas = (width: number, height: number): HTMLCanvasElement => {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  return canvas
}

const layer = (width: number, height: number): HTMLCanvasElement => {
  const canvas = makeCanvas(width, height)
  canvas.className = "absolute inset-0 size-full pointer-events-none"
  return canvas
}

const now = (): number => globalThis.performance?.now() ?? Date.now()

const paintLanes = (ctx: Ctx, width: number, height: number, scale: number, layout: MusicLayout): void => {
  ctx.fillStyle = MusicPaper
  ctx.fillRect(0, 0, width, height)
  const lanes = scaleLanes(layout.scale)
  const lane = height / lanes.length
  lanes.forEach((info, step) => {
    ctx.fillStyle =
      layout.scale === "major"
        ? (DegreeTints[info.degree] ?? MusicPaper)
        : (LaneTints[step % LaneTints.length] ?? MusicPaper)
    ctx.fillRect(0, height - (step + 1) * lane, width, lane)
    if (info.degree === 0 && step > 0) {
      ctx.fillStyle = TonicLine
      ctx.fillRect(0, height - step * lane - scale, width, 2 * scale)
    }
  })
  for (let column = 1; column < layout.columns; column++) {
    ctx.fillStyle = column % 4 === 0 ? BarLine : BeatLine
    const lineWidth = (column % 4 === 0 ? 2 : 1.2) * scale
    ctx.fillRect((column / layout.columns) * width - lineWidth / 2, 0, lineWidth, height)
  }
  const size = Math.min(lane * 0.42, 15 * scale)
  ctx.font = `700 ${size}px system-ui, sans-serif`
  ctx.textBaseline = "middle"
  ctx.fillStyle = LaneLabel
  lanes.forEach((info, step) => {
    ctx.fillText(info.name, 4 * scale, height - (step + 0.5) * lane)
  })
}

export class MusicPaintingPad {
  readonly #host: HTMLElement
  readonly #onChange: (state: MusicPadState) => void
  readonly #onNote: (instrument: InstrumentId, semitones: number, soft: boolean) => void
  readonly #listeners = new AbortController()
  readonly #lanes: HTMLCanvasElement
  readonly #ink: HTMLCanvasElement
  readonly #fx: HTMLCanvasElement
  readonly #sweep: HTMLDivElement
  readonly #lanesCtx: Ctx
  readonly #inkCtx: Ctx
  readonly #fxCtx: Ctx
  readonly #width: number
  readonly #height: number
  readonly #scale: number
  #marks: Array<Mark> = []
  #layout: MusicLayout = FreeLayout
  #history: Array<Snapshot> = []
  #settings: MusicSettings
  #score: Array<Note> = []
  #current: Array<Point> | null = null
  #pointer: number | null = null
  #rect: DOMRect | null = null
  #lastStep = -1
  #lastNoteAt = 0
  #glows: Array<Glow> = []
  #frame: number | null = null
  #playStart = 0
  #lastFraction = -1
  #reveal: { readonly start: number; readonly shown: number } | null = null

  static make(options: MusicPadOptions): Effect.Effect<MusicPaintingPad, CanvasContextUnavailable> {
    return Effect.gen(function* () {
      const host = options.host
      const stage = host.parentElement
      const aspect = fitAspect(stage?.clientWidth || 1, stage?.clientHeight || 1, config.minAspect, config.maxAspect)
      host.style.aspectRatio = String(aspect)
      host.style.width = `min(100cqw, calc(100cqh * ${aspect}))`
      const resolution = canvasResolution(
        host.clientWidth,
        host.clientHeight,
        globalThis.devicePixelRatio || 1,
        config.maxSide
      )
      const lanes = layer(resolution.width, resolution.height)
      const ink = layer(resolution.width, resolution.height)
      const fx = layer(resolution.width, resolution.height)
      const lanesCtx = yield* context2d(lanes)
      const inkCtx = yield* context2d(ink)
      const fxCtx = yield* context2d(fx)
      return new MusicPaintingPad(options, resolution, { lanes, ink, fx, lanesCtx, inkCtx, fxCtx })
    })
  }

  private constructor(
    options: MusicPadOptions,
    resolution: { readonly width: number; readonly height: number; readonly scale: number },
    surfaces: MusicSurfaces
  ) {
    this.#host = options.host
    this.#onChange = options.onChange
    this.#onNote = options.onNote
    this.#settings = options.settings
    this.#width = resolution.width
    this.#height = resolution.height
    this.#scale = resolution.scale
    this.#lanes = surfaces.lanes
    this.#ink = surfaces.ink
    this.#fx = surfaces.fx
    this.#lanesCtx = surfaces.lanesCtx
    this.#inkCtx = surfaces.inkCtx
    this.#fxCtx = surfaces.fxCtx
    this.#sweep = document.createElement("div")
    this.#sweep.className =
      "absolute top-0 bottom-0 left-0 w-[14px] -ml-[7px] rounded-full pointer-events-none opacity-0 transition-opacity duration-200 motion-reduce:transition-none"
    this.#sweep.style.background = `linear-gradient(90deg, transparent, ${SweepColor}, transparent)`
    this.#sweep.style.boxShadow = `0 0 24px 6px ${SweepColor}`
    this.#host.prepend(this.#lanes, this.#ink, this.#fx, this.#sweep)
    this.#paintLanes()
    const signal = this.#listeners.signal
    const host = this.#host
    host.addEventListener("pointerdown", (event) => this.#down(event), { signal })
    host.addEventListener("pointermove", (event) => this.#move(event), { signal })
    host.addEventListener("pointerup", (event) => this.#up(event), { signal })
    host.addEventListener("pointercancel", (event) => this.#up(event), { signal })
    host.addEventListener("touchmove", (event) => event.preventDefault(), { passive: false, signal })
    this.#applyPlaying(false)
  }

  configure(settings: MusicSettings): void {
    const wasPlaying = this.#settings.playing
    const tempoChanged = settings.tempo !== this.#settings.tempo
    this.#settings = settings
    if (settings.playing && wasPlaying && tempoChanged) {
      this.#keepPlace()
    }
    this.#applyPlaying(wasPlaying)
  }

  load(marks: ReadonlyArray<Mark>, layout: MusicLayout): void {
    this.#finishStroke()
    this.#remember()
    this.#marks = [...marks]
    this.#setLayout(layout)
    this.#reveal = reducedMotion() ? null : { start: now(), shown: 0 }
    this.#redraw()
    this.#report()
    this.#playStart = now() + (this.#reveal === null ? 0 : config.songReveal)
    this.#lastFraction = -1
    this.#sweep.style.transform = "translateX(0px)"
    this.#request()
  }

  undo(): void {
    this.#finishStroke()
    const previous = this.#history.pop()
    if (previous === undefined) {
      return
    }
    this.#reveal = null
    this.#marks = [...previous.marks]
    if (previous.layout !== this.#layout) {
      this.#setLayout(previous.layout)
      this.#keepPlace()
    }
    this.#redraw()
    this.#report()
  }

  clear(): void {
    this.#current = null
    this.#pointer = null
    this.#reveal = null
    this.#marks = []
    this.#history = []
    this.#setLayout(FreeLayout)
    this.#redraw()
    this.#report()
  }

  compose(square: boolean): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable> {
    const width = square ? Math.max(this.#width, this.#height) : this.#width
    const height = square ? width : this.#height
    const canvas = makeCanvas(width, height)
    return context2d(canvas).pipe(
      Effect.map((ctx) => {
        this.#finishStroke()
        ctx.fillStyle = MusicPaper
        ctx.fillRect(0, 0, width, height)
        const left = Math.round((width - this.#width) / 2)
        const top = Math.round((height - this.#height) / 2)
        ctx.drawImage(this.#lanes, left, top)
        ctx.drawImage(this.#ink, left, top)
        return canvas
      })
    )
  }

  destroy(): void {
    this.#listeners.abort()
    if (this.#frame !== null) {
      cancelAnimationFrame(this.#frame)
    }
    for (const node of [this.#lanes, this.#ink, this.#fx, this.#sweep]) {
      node.remove()
    }
    this.#host.style.aspectRatio = ""
    this.#host.style.width = ""
  }

  #steps(): number {
    return laneCount(this.#layout.scale)
  }

  #loop(): number {
    return loopLength(this.#layout.columns, beatLength(this.#settings.tempo, config.slowBeatMs, config.fastBeatMs))
  }

  #keepPlace(): void {
    if (this.#lastFraction >= 0) {
      this.#playStart = now() - this.#lastFraction * this.#loop()
    }
  }

  #setLayout(layout: MusicLayout): void {
    this.#layout = layout
    this.#paintLanes()
  }

  #paintLanes(): void {
    paintLanes(this.#lanesCtx, this.#width, this.#height, this.#scale, this.#layout)
  }

  #remember(): void {
    this.#history.push({ marks: [...this.#marks], layout: this.#layout })
    if (this.#history.length > historyLimit) {
      this.#history.shift()
    }
  }

  #report(): void {
    this.#score = scoreFromMarks(this.#marks, {
      columns: this.#layout.columns,
      steps: this.#steps(),
      maxPerColumn: config.maxPerColumn
    })
    this.#onChange({ marks: this.#marks.length, song: this.#layout.song })
  }

  #applyPlaying(wasPlaying: boolean): void {
    const playing = this.#settings.playing
    this.#sweep.style.opacity = playing ? "1" : "0"
    if (playing && !wasPlaying) {
      this.#playStart = Math.max(now(), this.#revealEnd())
      this.#lastFraction = -1
      this.#sweep.style.transform = "translateX(0px)"
    }
    this.#request()
  }

  #revealEnd(): number {
    return this.#reveal === null ? 0 : this.#reveal.start + config.songReveal
  }

  #lineWidth(): number {
    const column = this.#width / this.#layout.columns
    const lane = this.#height / this.#steps()
    return Math.min(config.lineWidth * this.#scale, column * config.columnFill, lane * config.laneFill)
  }

  #strokeMark(ctx: Ctx, points: ReadonlyArray<Point>, color: string, gloss: boolean): void {
    const absolute = points.map((point) => ({ x: point.x * this.#width, y: point.y * this.#height }))
    const width = this.#lineWidth()
    ctx.save()
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.beginPath()
    curvesThrough(absolute).forEach((curve, index) => {
      if (index === 0) {
        ctx.moveTo(curve.from.x, curve.from.y)
      }
      if (curve.from.x === curve.to.x && curve.from.y === curve.to.y) {
        ctx.lineTo(curve.to.x + 0.01, curve.to.y)
      } else {
        ctx.quadraticCurveTo(curve.control.x, curve.control.y, curve.to.x, curve.to.y)
      }
    })
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
    if (!gloss) {
      ctx.restore()
      return
    }
    ctx.translate(-width * 0.12, -width * 0.16)
    ctx.strokeStyle = PaintGloss
    ctx.lineWidth = width * 0.28
    ctx.stroke()
    ctx.restore()
  }

  #redraw(): void {
    this.#inkCtx.clearRect(0, 0, this.#width, this.#height)
    const shown = this.#reveal === null ? this.#marks.length : this.#reveal.shown
    this.#marks.slice(0, shown).forEach((mark) => {
      this.#strokeMark(this.#inkCtx, mark.points, instrumentColor(mark.instrument), true)
    })
  }

  #toPoint(event: PointerEvent): Point {
    const rect = this.#rect ?? this.#ink.getBoundingClientRect()
    return {
      x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
      y: clamp((event.clientY - rect.top) / rect.height, 0, 1)
    }
  }

  #sing(point: Point, force: boolean): void {
    const step = stepForY(point.y, this.#steps())
    const at = now()
    if (!force && step === this.#lastStep && at - this.#lastNoteAt < config.paintNoteGapMs * 3) {
      return
    }
    if (!force && at - this.#lastNoteAt < config.paintNoteGapMs) {
      return
    }
    this.#lastStep = step
    this.#lastNoteAt = at
    if (this.#settings.sound) {
      this.#onNote(this.#settings.instrument, laneSemitones(this.#layout.scale, step), true)
    }
    this.#glow(point, instrumentColor(this.#settings.instrument), 0.7)
  }

  #glow(point: Point, color: string, size: number): void {
    if (reducedMotion()) {
      return
    }
    this.#glows.push({ x: point.x * this.#width, y: point.y * this.#height, color, size, born: now() })
    this.#request()
  }

  #down(event: PointerEvent): void {
    if (this.#pointer !== null || event.button > 0) {
      return
    }
    event.preventDefault()
    this.#finishReveal()
    this.#host.setPointerCapture?.(event.pointerId)
    this.#pointer = event.pointerId
    this.#rect = this.#ink.getBoundingClientRect()
    const point = this.#toPoint(event)
    this.#current = [point]
    this.#strokeMark(this.#inkCtx, [point], instrumentColor(this.#settings.instrument), false)
    this.#sing(point, true)
  }

  #move(event: PointerEvent): void {
    if (event.pointerId !== this.#pointer || this.#current === null) {
      return
    }
    event.preventDefault()
    const coalesced = event.getCoalescedEvents?.() ?? []
    for (const sample of coalesced.length > 0 ? coalesced : [event]) {
      const point = this.#toPoint(sample)
      const last = this.#current.at(-1)
      if (last !== undefined && Math.hypot(point.x - last.x, point.y - last.y) * this.#width < 1.5 * this.#scale) {
        continue
      }
      this.#current.push(point)
      const tail = this.#current.slice(-4)
      this.#strokeMark(this.#inkCtx, tail, instrumentColor(this.#settings.instrument), false)
      this.#sing(point, false)
    }
  }

  #up(event: PointerEvent): void {
    if (event.pointerId !== this.#pointer) {
      return
    }
    this.#finishStroke()
  }

  #finishStroke(): void {
    const points = this.#current
    this.#current = null
    this.#pointer = null
    this.#rect = null
    if (points === null) {
      return
    }
    this.#remember()
    this.#marks.push({ instrument: this.#settings.instrument, points })
    this.#redraw()
    this.#report()
  }

  #finishReveal(): void {
    if (this.#reveal !== null) {
      this.#reveal = null
      this.#redraw()
    }
  }

  #playColumn(column: number): void {
    for (const note of notesInColumn(this.#score, column)) {
      if (this.#settings.sound) {
        this.#onNote(note.instrument, laneSemitones(this.#layout.scale, note.step), false)
      }
      this.#glow({ x: note.x, y: note.y }, instrumentColor(note.instrument), 1.4)
    }
  }

  #request(): void {
    if (this.#frame === null && (this.#settings.playing || this.#glows.length > 0 || this.#reveal !== null)) {
      this.#frame = requestAnimationFrame(() => this.#tick())
    }
  }

  #advanceReveal(at: number): void {
    if (this.#reveal === null) {
      return
    }
    const progress = Math.min(1, (at - this.#reveal.start) / config.songReveal)
    const shown = Math.ceil(progress * this.#marks.length)
    if (shown !== this.#reveal.shown) {
      const added = this.#marks.slice(this.#reveal.shown, shown)
      this.#reveal = { start: this.#reveal.start, shown }
      for (const mark of added) {
        this.#strokeMark(this.#inkCtx, mark.points, instrumentColor(mark.instrument), true)
        const point = mark.points[0]
        if (point !== undefined) {
          this.#glow(point, instrumentColor(mark.instrument), 0.6)
        }
      }
    }
    if (progress >= 1) {
      this.#reveal = null
    }
  }

  #tick(): void {
    this.#frame = null
    const at = now()
    this.#advanceReveal(at)
    if (this.#settings.playing && at >= this.#playStart) {
      const fraction = sweepAt(at - this.#playStart, this.#loop())
      const columns = this.#layout.columns
      if (this.#lastFraction < 0) {
        this.#playColumn(0)
        this.#lastFraction = 0
      }
      for (const column of columnsCrossed(this.#lastFraction, fraction, columns)) {
        this.#playColumn(column)
      }
      this.#lastFraction = fraction
      const shown = this.#ink.clientWidth
      this.#sweep.style.transform = `translateX(${(fraction * shown).toFixed(1)}px)`
    }
    this.#drawGlows(at)
    this.#request()
  }

  #drawGlows(at: number): void {
    const fx = this.#fxCtx
    fx.clearRect(0, 0, this.#width, this.#height)
    const radius = Math.max(this.#lineWidth(), 10 * this.#scale)
    this.#glows = this.#glows.filter((glow) => at - glow.born < config.glowMs)
    for (const glow of this.#glows) {
      const progress = (at - glow.born) / config.glowMs
      const size = radius * glow.size * (0.8 + progress * 1.6)
      fx.save()
      fx.globalAlpha = 1 - progress
      const gradient = fx.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, size)
      gradient.addColorStop(0, NoteGlow)
      gradient.addColorStop(0.35, glow.color)
      gradient.addColorStop(1, "rgba(255, 255, 255, 0)")
      fx.fillStyle = gradient
      fx.beginPath()
      fx.arc(glow.x, glow.y, size, 0, Math.PI * 2)
      fx.fill()
      fx.strokeStyle = glow.color
      fx.lineWidth = 3 * this.#scale * (1 - progress)
      fx.beginPath()
      fx.arc(glow.x, glow.y, size * 1.15, 0, Math.PI * 2)
      fx.stroke()
      fx.restore()
    }
  }
}
