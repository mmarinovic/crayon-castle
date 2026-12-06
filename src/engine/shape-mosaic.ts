import type { Point } from "./geometry.ts"
import { shuffle } from "./random.ts"
import type { Random } from "./random.ts"

export interface Box {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

export const MosaicShapes = [
  "hexagon",
  "trapezoid",
  "rhombus",
  "triangle",
  "square",
  "tanLarge",
  "tanMedium",
  "tanSmall",
  "tanSquare",
  "tanParallelogram"
] as const
export type MosaicShape = (typeof MosaicShapes)[number]

export interface Pose {
  readonly shape: MosaicShape
  readonly x: number
  readonly y: number
  readonly turn: number
  readonly flip: boolean
}

const H = Math.sqrt(3) / 2

export const lattice = (i: number, j: number): Point => ({ x: i + j / 2, y: -j * H })

const RawOutlines: Readonly<Record<MosaicShape, ReadonlyArray<Point>>> = {
  hexagon: [lattice(0, 0), lattice(1, 0), lattice(1, 1), lattice(0, 2), lattice(-1, 2), lattice(-1, 1)],
  trapezoid: [lattice(0, 0), lattice(2, 0), lattice(1, 1), lattice(0, 1)],
  rhombus: [lattice(0, 0), lattice(1, 0), lattice(1, 1), lattice(0, 1)],
  triangle: [lattice(0, 0), lattice(1, 0), lattice(0, 1)],
  square: [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: -1 },
    { x: 0, y: -1 }
  ],
  tanLarge: [
    { x: 0, y: 0 },
    { x: 4, y: 0 },
    { x: 2, y: -2 }
  ],
  tanMedium: [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 0, y: -2 }
  ],
  tanSmall: [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 1, y: -1 }
  ],
  tanSquare: [
    { x: 0, y: 0 },
    { x: 1, y: -1 },
    { x: 0, y: -2 },
    { x: -1, y: -1 }
  ],
  tanParallelogram: [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 3, y: -1 },
    { x: 1, y: -1 }
  ]
}

export const isChiral = (shape: MosaicShape): boolean => shape === "tanParallelogram"

export const isTangram = (shape: MosaicShape): boolean => shape.startsWith("tan")

export const areaOf = (points: ReadonlyArray<Point>): number => {
  let sum = 0
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length] ?? point
    sum += point.x * next.y - next.x * point.y
  })
  return Math.abs(sum) / 2
}

export const centroidOf = (points: ReadonlyArray<Point>): Point => {
  let sum = 0
  let cx = 0
  let cy = 0
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length] ?? point
    const cross = point.x * next.y - next.x * point.y
    sum += cross
    cx += (point.x + next.x) * cross
    cy += (point.y + next.y) * cross
  })
  if (Math.abs(sum) < 1e-12) {
    const n = Math.max(1, points.length)
    return {
      x: points.reduce((total, point) => total + point.x, 0) / n,
      y: points.reduce((total, point) => total + point.y, 0) / n
    }
  }
  return { x: cx / (3 * sum), y: cy / (3 * sum) }
}

const centered = (shape: MosaicShape): ReadonlyArray<Point> => {
  const raw = RawOutlines[shape]
  const center = centroidOf(raw)
  return raw.map((point) => ({ x: point.x - center.x, y: point.y - center.y }))
}

const Centered: Readonly<Record<MosaicShape, ReadonlyArray<Point>>> = {
  hexagon: centered("hexagon"),
  trapezoid: centered("trapezoid"),
  rhombus: centered("rhombus"),
  triangle: centered("triangle"),
  square: centered("square"),
  tanLarge: centered("tanLarge"),
  tanMedium: centered("tanMedium"),
  tanSmall: centered("tanSmall"),
  tanSquare: centered("tanSquare"),
  tanParallelogram: centered("tanParallelogram")
}

export const shapeArea = (shape: MosaicShape): number => areaOf(RawOutlines[shape])

const shapeRadius = (shape: MosaicShape): number =>
  Math.max(...Centered[shape].map((point) => Math.hypot(point.x, point.y)))

const normalTurn = (turn: number): number => ((Math.round(turn) % 360) + 360) % 360

export const poseVertices = (pose: Pose): ReadonlyArray<Point> => {
  const angle = (pose.turn * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return Centered[pose.shape].map((point) => {
    const x = pose.flip ? -point.x : point.x
    return { x: pose.x + x * cos - point.y * sin, y: pose.y + x * sin + point.y * cos }
  })
}

export const turnPose = (pose: Pose, step: number): Pose => ({ ...pose, turn: normalTurn(pose.turn + step) })

export const flipPose = (pose: Pose): Pose => ({ ...pose, flip: !pose.flip })

const movePose = (pose: Pose, x: number, y: number): Pose => ({ ...pose, x, y })

export const boxOf = (points: ReadonlyArray<Point>): Box => {
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}

export const samePoints = (a: ReadonlyArray<Point>, b: ReadonlyArray<Point>, eps = 1e-6): boolean =>
  a.length === b.length &&
  a.every((point) => b.some((other) => Math.abs(point.x - other.x) < eps && Math.abs(point.y - other.y) < eps))

const resolvePose = (shape: MosaicShape, points: ReadonlyArray<Point>, step = 15): Pose | null => {
  const center = centroidOf(points)
  for (let turn = 0; turn < 360; turn += step) {
    for (const flip of [false, true]) {
      const pose: Pose = { shape, x: center.x, y: center.y, turn, flip }
      if (samePoints(poseVertices(pose), points, 1e-4)) {
        return pose
      }
    }
  }
  return null
}

const cross = (o: Point, a: Point, b: Point): number => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)

const insideConvex = (point: Point, polygon: ReadonlyArray<Point>, eps = 1e-6): boolean => {
  let sign = 0
  for (let index = 0; index < polygon.length; index++) {
    const a = polygon[index]
    const b = polygon[(index + 1) % polygon.length]
    if (a === undefined || b === undefined) {
      continue
    }
    const value = cross(a, b, point)
    if (Math.abs(value) <= eps) {
      continue
    }
    const current = value > 0 ? 1 : -1
    if (sign !== 0 && current !== sign) {
      return false
    }
    sign = current
  }
  return true
}

const project = (polygon: ReadonlyArray<Point>, axis: Point): readonly [number, number] => {
  const values = polygon.map((point) => point.x * axis.x + point.y * axis.y)
  return [Math.min(...values), Math.max(...values)]
}

const axesOf = (polygon: ReadonlyArray<Point>): ReadonlyArray<Point> =>
  polygon.map((point, index) => {
    const next = polygon[(index + 1) % polygon.length] ?? point
    const dx = next.x - point.x
    const dy = next.y - point.y
    const length = Math.hypot(dx, dy) || 1
    return { x: -dy / length, y: dx / length }
  })

export const overlaps = (a: ReadonlyArray<Point>, b: ReadonlyArray<Point>, eps = 1e-4): boolean =>
  [...axesOf(a), ...axesOf(b)].every((axis) => {
    const [minA, maxA] = project(a, axis)
    const [minB, maxB] = project(b, axis)
    return Math.min(maxA, maxB) - Math.max(minA, minB) > eps
  })

const samplePoints = (polygon: ReadonlyArray<Point>, steps = 4, shrink = 0.94): ReadonlyArray<Point> => {
  const center = centroidOf(polygon)
  const points: Array<Point> = [center]
  polygon.forEach((a, index) => {
    const b = polygon[(index + 1) % polygon.length] ?? a
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; i + j <= steps; j++) {
        const u = i / steps
        const v = j / steps
        const w = 1 - u - v
        const x = center.x * w + a.x * u + b.x * v
        const y = center.y * w + a.y * u + b.y * v
        points.push({ x: center.x + (x - center.x) * shrink, y: center.y + (y - center.y) * shrink })
      }
    }
  })
  return points
}

export const insideRegion = (polygon: ReadonlyArray<Point>, region: ReadonlyArray<ReadonlyArray<Point>>): boolean =>
  polygon.every((point) => region.some((part) => insideConvex(point, part, 1e-5))) &&
  samplePoints(polygon).every((point) => region.some((part) => insideConvex(point, part, 1e-5)))

const insideBox = (polygon: ReadonlyArray<Point>, box: Box, eps = 1e-6): boolean =>
  polygon.every(
    (point) =>
      point.x >= box.x - eps &&
      point.x <= box.x + box.w + eps &&
      point.y >= box.y - eps &&
      point.y <= box.y + box.h + eps
  )

const clearOf = (polygon: ReadonlyArray<Point>, others: ReadonlyArray<ReadonlyArray<Point>>): boolean =>
  others.every((other) => !overlaps(polygon, other))

const shifts = (
  pose: Pose,
  targets: ReadonlyArray<Point>,
  radius: number,
  includeStill: boolean
): ReadonlyArray<Point> => {
  const vertices = poseVertices(pose)
  const found: Array<Point & { readonly d: number }> = []
  vertices.forEach((vertex) =>
    targets.forEach((target) => {
      const x = target.x - vertex.x
      const y = target.y - vertex.y
      const d = Math.hypot(x, y)
      if (d <= radius && !found.some((other) => Math.abs(other.x - x) < 1e-6 && Math.abs(other.y - y) < 1e-6)) {
        found.push({ x, y, d })
      }
    })
  )
  const sorted = found.sort((a, b) => a.d - b.d).map(({ x, y }) => ({ x, y }))
  return includeStill ? [...sorted, { x: 0, y: 0 }] : sorted
}

export const snapToSlot = (
  pose: Pose,
  slots: ReadonlyArray<Pose>,
  open: ReadonlyArray<number>,
  radius: number
): number | null => {
  const vertices = poseVertices(pose)
  let best: number | null = null
  let bestDistance = radius
  open.forEach((index) => {
    const slot = slots[index]
    if (slot === undefined || slot.shape !== pose.shape) {
      return
    }
    const d = Math.hypot(slot.x - pose.x, slot.y - pose.y)
    if (d > bestDistance) {
      return
    }
    const moved = vertices.map((point) => ({ x: point.x + slot.x - pose.x, y: point.y + slot.y - pose.y }))
    if (samePoints(moved, poseVertices(slot), 1e-4)) {
      best = index
      bestDistance = d
    }
  })
  return best
}

const nearSlotOfShape = (
  pose: Pose,
  slots: ReadonlyArray<Pose>,
  open: ReadonlyArray<number>,
  radius: number
): number | null => {
  let best: number | null = null
  let bestDistance = radius
  open.forEach((index) => {
    const slot = slots[index]
    if (slot === undefined || slot.shape !== pose.shape) {
      return
    }
    const d = Math.hypot(slot.x - pose.x, slot.y - pose.y)
    if (d <= bestDistance) {
      best = index
      bestDistance = d
    }
  })
  return best
}

export const snapToRegion = (
  pose: Pose,
  slots: ReadonlyArray<Pose>,
  placed: ReadonlyArray<Pose>,
  radius: number
): Pose | null => {
  const region = slots.map(poseVertices)
  const others = placed.map(poseVertices)
  const targets = [...region.flat(), ...others.flat()]
  for (const shift of shifts(pose, targets, radius, false)) {
    const moved = movePose(pose, pose.x + shift.x, pose.y + shift.y)
    const vertices = poseVertices(moved)
    if (insideRegion(vertices, region) && clearOf(vertices, others)) {
      return moved
    }
  }
  return null
}

export const snapFree = (pose: Pose, board: Box, placed: ReadonlyArray<Pose>, radius: number): Pose | null => {
  const others = placed.map(poseVertices)
  for (const shift of shifts(pose, others.flat(), radius, true)) {
    const moved = movePose(pose, pose.x + shift.x, pose.y + shift.y)
    const vertices = poseVertices(moved)
    if (insideBox(vertices, board) && clearOf(vertices, others)) {
      return moved
    }
  }
  return null
}

export const isCovered = (slots: ReadonlyArray<Pose>, placed: ReadonlyArray<Pose>): boolean => {
  const target = slots.reduce((total, slot) => total + shapeArea(slot.shape), 0)
  const filled = placed.reduce((total, pose) => total + shapeArea(pose.shape), 0)
  return filled >= target - 1e-6
}

export const openSlots = (slots: ReadonlyArray<Pose>, placed: ReadonlyArray<Pose>): ReadonlyArray<number> => {
  const covers = placed.map(poseVertices)
  return slots.flatMap((slot, index) =>
    covers.some((cover) => insideConvex({ x: slot.x, y: slot.y }, cover, 1e-6)) ? [] : [index]
  )
}

export interface ShapeOutline {
  readonly shape: MosaicShape
  readonly points: ReadonlyArray<Point>
}

export const slotsOf = (pieces: ReadonlyArray<ShapeOutline>): ReadonlyArray<Pose> =>
  pieces.flatMap((piece) => {
    const pose = resolvePose(piece.shape, piece.points)
    return pose === null ? [] : [pose]
  })

export interface MosaicStage {
  readonly view: Box
  readonly window: Box
  readonly tray: Box
  readonly cells: ReadonlyArray<Point>
  readonly cell: number
  readonly radius: number
  readonly fill: number
}

export const padBox = (box: Box, pad: number): Box => ({
  x: box.x - pad,
  y: box.y - pad,
  w: box.w + pad * 2,
  h: box.h + pad * 2
})

const inBox = (point: Point, box: Box): boolean =>
  point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h

export const mosaicStage = (
  window: Box,
  trayShapes: ReadonlyArray<MosaicShape>,
  wide: boolean,
  fill: number
): MosaicStage => {
  const count = Math.max(1, trayShapes.length)
  const radius = Math.max(0.5, ...trayShapes.map(shapeRadius))
  const biggest = radius * 2.3
  const columns = wide ? (count <= 3 ? 1 : 2) : Math.min(count, 3)
  const rows = Math.ceil(count / columns)
  const cell = wide
    ? Math.min(window.h / Math.max(rows, 3), biggest, (window.w * 0.62) / columns)
    : Math.min(window.w / 3, biggest, (window.h * 0.9) / rows)
  const gap = cell * 0.2
  const tray: Box = wide
    ? { x: window.x + window.w + gap, y: window.y + (window.h - rows * cell) / 2, w: columns * cell, h: rows * cell }
    : { x: window.x + (window.w - columns * cell) / 2, y: window.y + window.h + gap, w: columns * cell, h: rows * cell }
  const cells = trayShapes.map((_, index) => {
    const column = index % columns
    const row = Math.floor(index / columns)
    const inRow = Math.min(columns, count - row * columns)
    const shift = wide ? 0 : ((columns - inRow) * cell) / 2
    return { x: tray.x + shift + (column + 0.5) * cell, y: tray.y + (row + 0.5) * cell }
  })
  const right = Math.max(window.x + window.w, tray.x + tray.w)
  const bottom = Math.max(window.y + window.h, tray.y + tray.h)
  const top = Math.min(window.y, tray.y)
  const left = Math.min(window.x, tray.x)
  return {
    view: { x: left, y: top, w: right - left, h: bottom - top },
    window,
    tray,
    cells,
    cell,
    radius,
    fill
  }
}

export const trayScaleOf = (stage: MosaicStage, shape: MosaicShape): number =>
  Math.min(1, (stage.cell * stage.fill) / (2 * Math.max(shapeRadius(shape), stage.radius * 0.62)))

export type PieceSpot = "tray" | "loose" | "placed"

export interface MosaicPiece {
  readonly id: number
  readonly shape: MosaicShape
  readonly x: number
  readonly y: number
  readonly turn: number
  readonly flip: boolean
  readonly spot: PieceSpot
  readonly home: number
  readonly slot: number | null
  readonly glass: number
}

export interface GlassPalette {
  readonly shapes: Readonly<Record<MosaicShape, number>>
  readonly tans: ReadonlyArray<number>
}

interface DealRules {
  readonly tray: "exact" | "bins"
  readonly preturned: boolean
  readonly flips: boolean
}

export interface Deal {
  readonly cells: ReadonlyArray<MosaicShape>
  readonly pieces: ReadonlyArray<MosaicPiece>
}

export const FreeShapes: ReadonlyArray<MosaicShape> = ["hexagon", "trapezoid", "rhombus", "triangle", "square"]

export const piecePose = (piece: MosaicPiece): Pose => ({
  shape: piece.shape,
  x: piece.x,
  y: piece.y,
  turn: piece.turn,
  flip: piece.flip
})

export const withPose = (piece: MosaicPiece, pose: Pose): MosaicPiece => ({
  ...piece,
  x: pose.x,
  y: pose.y,
  turn: pose.turn,
  flip: pose.flip
})

const glassFor = (palette: GlassPalette, shape: MosaicShape, index: number): number =>
  isTangram(shape) ? (palette.tans[index % palette.tans.length] ?? 0) : palette.shapes[shape]

const dealTurnStep = (shape: MosaicShape, flips: boolean): number => (isTangram(shape) ? (flips ? 45 : 90) : 60)

const pickTurn = (random: Random, step: number): number => Math.floor(random() * (360 / step)) * step

export const trayPieces = (shapes: ReadonlyArray<MosaicShape>, palette: GlassPalette): ReadonlyArray<MosaicPiece> =>
  shapes.map((shape, index) => ({
    id: index,
    shape,
    x: 0,
    y: 0,
    turn: 0,
    flip: false,
    spot: "tray",
    home: index,
    slot: null,
    glass: glassFor(palette, shape, index)
  }))

export const dealPieces = (
  slots: ReadonlyArray<Pose>,
  rules: DealRules,
  palette: GlassPalette,
  random: Random
): Deal => {
  if (rules.tray === "bins") {
    return { cells: FreeShapes, pieces: trayPieces(FreeShapes, palette) }
  }
  const order = shuffle(
    slots.map((_, index) => index),
    random
  )
  const turnStep = dealTurnStep(slots[0]?.shape ?? "triangle", rules.flips)
  return {
    cells: order.map((index) => slots[index]?.shape ?? "triangle"),
    pieces: order.map((slotIndex, home) => {
      const slot = slots[slotIndex] ?? { shape: "triangle", x: 0, y: 0, turn: 0, flip: false }
      return {
        id: home,
        shape: slot.shape,
        x: 0,
        y: 0,
        turn: rules.preturned ? slot.turn : pickTurn(random, turnStep),
        flip: rules.flips && isChiral(slot.shape) ? random() < 0.5 : slot.flip,
        spot: "tray",
        home,
        slot: null,
        glass: glassFor(palette, slot.shape, slotIndex)
      }
    })
  }
}

export const pickDesign = <A extends string>(
  options: ReadonlyArray<A>,
  played: ReadonlyArray<string>,
  random: Random
): A | undefined => {
  const fresh = options.filter((name) => !played.includes(name))
  const pool = fresh.length > 0 ? fresh : options
  return pool[Math.floor(random() * pool.length)] ?? options[0]
}

export const designWindow = (slots: ReadonlyArray<Pose>, pad: number): Box => {
  const box = boxOf(slots.flatMap(poseVertices))
  return padBox(box, Math.max(box.w, box.h) * pad)
}

export interface MosaicBoard {
  readonly mode: "free" | "slots" | "region"
  readonly slots: ReadonlyArray<Pose>
  readonly window: Box
}

export const placedCount = (pieces: ReadonlyArray<MosaicPiece>): number =>
  pieces.filter((piece) => piece.spot === "placed").length

export interface Pane extends Pose {
  readonly glass: number
}

export const placedPanes = (pieces: ReadonlyArray<MosaicPiece>): ReadonlyArray<Pane> =>
  pieces.flatMap((piece) => (piece.spot === "placed" ? [{ ...piecePose(piece), glass: piece.glass }] : []))

const placedPoses = (pieces: ReadonlyArray<MosaicPiece>, except: number): ReadonlyArray<Pose> =>
  pieces.flatMap((piece) => (piece.spot === "placed" && piece.id !== except ? [piecePose(piece)] : []))

const takenSlots = (pieces: ReadonlyArray<MosaicPiece>, except: number): ReadonlyArray<number> =>
  pieces.flatMap((piece) => (piece.spot === "placed" && piece.id !== except && piece.slot !== null ? [piece.slot] : []))

export const openSlotList = (
  board: MosaicBoard,
  pieces: ReadonlyArray<MosaicPiece>,
  except: number
): ReadonlyArray<number> => {
  if (board.mode === "slots") {
    const taken = takenSlots(pieces, except)
    return board.slots.flatMap((_, index) => (taken.includes(index) ? [] : [index]))
  }
  return openSlots(board.slots, placedPoses(pieces, except))
}

export interface Landing {
  readonly piece: MosaicPiece
  readonly placed: boolean
  readonly nudge: boolean
}

const snapped = (piece: MosaicPiece, pose: Pose, snap: Pose | null): Landing =>
  snap === null
    ? { piece: { ...withPose(piece, pose), spot: "loose", slot: null }, placed: false, nudge: false }
    : { piece: { ...withPose(piece, snap), spot: "placed", slot: null }, placed: true, nudge: false }

export const land = (
  board: MosaicBoard,
  pieces: ReadonlyArray<MosaicPiece>,
  piece: MosaicPiece,
  pose: Pose,
  radius: number,
  nudgeReach: number
): Landing => {
  if (board.mode === "free") {
    return snapped(piece, pose, snapFree(pose, board.window, placedPoses(pieces, piece.id), radius))
  }
  if (board.mode === "region") {
    return snapped(piece, pose, snapToRegion(pose, board.slots, placedPoses(pieces, piece.id), radius))
  }
  const open = openSlotList(board, pieces, piece.id)
  const slot = snapToSlot(pose, board.slots, open, radius)
  const target = slot === null ? undefined : board.slots[slot]
  if (slot !== null && target !== undefined) {
    return {
      piece: { ...withPose(piece, { ...pose, x: target.x, y: target.y }), spot: "placed", slot },
      placed: true,
      nudge: false
    }
  }
  return {
    piece: { ...withPose(piece, pose), spot: "loose", slot: null },
    placed: false,
    nudge: nearSlotOfShape(pose, board.slots, open, radius * nudgeReach) !== null
  }
}

export const isComplete = (board: MosaicBoard, pieces: ReadonlyArray<MosaicPiece>): boolean =>
  board.mode === "slots"
    ? takenSlots(pieces, -1).length >= board.slots.length
    : isCovered(board.slots, placedPoses(pieces, -1))

export interface Hint {
  readonly slot: number
  readonly piece: MosaicPiece | undefined
}

export const hintFor = (board: MosaicBoard, pieces: ReadonlyArray<MosaicPiece>): Hint | null => {
  const open = openSlotList(board, pieces, -1)
  const slotIndex = open.find((index) => {
    const slot = board.slots[index]
    return slot !== undefined && pieces.some((piece) => piece.spot !== "placed" && piece.shape === slot.shape)
  })
  const slot = slotIndex === undefined ? undefined : board.slots[slotIndex]
  if (slotIndex === undefined || slot === undefined) {
    return null
  }
  const piece =
    pieces.find((other) => other.spot === "loose" && other.shape === slot.shape) ??
    pieces.find((other) => other.spot === "tray" && other.shape === slot.shape)
  return { slot: slotIndex, piece: piece === undefined ? undefined : { ...piece, turn: slot.turn, flip: slot.flip } }
}

const replacePiece = (pieces: ReadonlyArray<MosaicPiece>, piece: MosaicPiece): ReadonlyArray<MosaicPiece> =>
  pieces.map((other) => (other.id === piece.id ? piece : other))

const returnToTray = (
  pieces: ReadonlyArray<MosaicPiece>,
  piece: MosaicPiece,
  bins: boolean
): ReadonlyArray<MosaicPiece> =>
  piece.spot === "tray"
    ? pieces
    : bins
      ? pieces.filter((other) => other.id !== piece.id)
      : replacePiece(pieces, { ...piece, spot: "tray", slot: null })

const binRefill = (piece: MosaicPiece, bins: boolean, nextId: number): ReadonlyArray<MosaicPiece> =>
  bins && piece.spot === "tray" ? [{ ...piece, id: nextId, spot: "tray", turn: 0, flip: false, slot: null }] : []

export interface MosaicPlay {
  readonly pieces: ReadonlyArray<MosaicPiece>
  readonly nextId: number
  readonly selected: number | null
  readonly misses: number
  readonly hints: number
  readonly hintSlot: number | null
  readonly popped: number | null
  readonly pops: number
  readonly nudge: number | null
}

interface Played<P> {
  readonly play: P
  readonly placed: boolean
}

const settle = <P extends MosaicPlay>(play: P, id: number, landing: Landing): P => ({
  ...play,
  selected: landing.placed ? null : id,
  popped: landing.placed ? id : play.popped,
  pops: landing.placed ? play.pops + 1 : play.pops,
  hintSlot: landing.placed ? null : play.hintSlot
})

export const turnOnBoard = <P extends MosaicPlay>(
  board: MosaicBoard,
  play: P,
  piece: MosaicPiece,
  pose: Pose,
  radius: number,
  nudgeReach: number
): Played<P> | null => {
  if (piece.spot === "placed") {
    return null
  }
  if (piece.spot === "tray") {
    return {
      play: { ...play, pieces: replacePiece(play.pieces, withPose(piece, pose)), selected: piece.id, nudge: null },
      placed: false
    }
  }
  const landing = land(board, play.pieces, piece, pose, radius, nudgeReach)
  return {
    play: {
      ...settle(play, piece.id, landing),
      pieces: replacePiece(play.pieces, landing.piece),
      nudge: landing.placed ? null : play.nudge
    },
    placed: landing.placed
  }
}

export interface DropRules {
  readonly bins: boolean
  readonly limit: number
  readonly trayZone: Box
  readonly boardPad: number
  readonly radius: number
  readonly nudgeReach: number
  readonly countMiss: boolean
}

export type Drop<P> =
  | { readonly _tag: "Tray"; readonly play: P }
  | { readonly _tag: "Full" }
  | { readonly _tag: "Board"; readonly play: P; readonly placed: boolean }

export const dropOnBoard = <P extends MosaicPlay>(
  board: MosaicBoard,
  play: P,
  piece: MosaicPiece,
  center: Point,
  rules: DropRules
): Drop<P> => {
  if (inBox(center, rules.trayZone) || !inBox(center, padBox(board.window, rules.boardPad))) {
    return {
      _tag: "Tray",
      play: { ...play, pieces: returnToTray(play.pieces, piece, rules.bins), selected: piece.id, nudge: null }
    }
  }
  if (rules.bins && play.pieces.filter((other) => other.spot !== "tray").length >= rules.limit) {
    return { _tag: "Full" }
  }
  const landing = land(board, play.pieces, piece, { ...piecePose(piece), ...center }, rules.radius, rules.nudgeReach)
  const refill = binRefill(piece, rules.bins, play.nextId)
  return {
    _tag: "Board",
    play: {
      ...settle(play, piece.id, landing),
      pieces: [...replacePiece(play.pieces, landing.piece), ...refill],
      nextId: play.nextId + refill.length,
      misses: rules.countMiss && !landing.placed ? play.misses + 1 : play.misses,
      nudge: landing.nudge ? piece.id : null
    },
    placed: landing.placed
  }
}

export const giveHint = <P extends MosaicPlay>(board: MosaicBoard, play: P): P | null => {
  const hint = hintFor(board, play.pieces)
  if (hint === null) {
    return null
  }
  const piece = hint.piece
  return {
    ...play,
    pieces: piece === undefined ? play.pieces : replacePiece(play.pieces, piece),
    hintSlot: hint.slot,
    selected: piece?.id ?? null,
    nudge: piece?.id ?? null,
    hints: play.hints + 1
  }
}

export const recolorPiece = <P extends MosaicPlay>(play: P, piece: MosaicPiece): P => ({
  ...play,
  pieces: replacePiece(play.pieces, { ...piece, glass: piece.glass + 1 }),
  popped: piece.id,
  pops: play.pops + 1
})
