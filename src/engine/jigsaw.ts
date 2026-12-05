import { shuffle } from "./random.ts"
import type { Random } from "./random.ts"
import { clamp } from "./geometry.ts"

export interface JigsawPoint {
  readonly x: number
  readonly y: number
}

export interface JigsawEdge {
  readonly out: 1 | -1
  readonly shift: number
}

export interface JigsawEdges {
  readonly cols: number
  readonly rows: number
  readonly horizontal: ReadonlyArray<ReadonlyArray<JigsawEdge>>
  readonly vertical: ReadonlyArray<ReadonlyArray<JigsawEdge>>
}

export interface JigsawLayout {
  readonly width: number
  readonly height: number
  readonly board: JigsawPoint
  readonly boardSize: number
  readonly cell: number
}

export interface JigsawPiece {
  readonly index: number
  readonly col: number
  readonly row: number
  readonly home: JigsawPoint
  readonly path: string
}

export const gridSide = (pieces: number): number => Math.max(1, Math.round(Math.sqrt(pieces)))

const edge = (random: Random, maxShift: number): JigsawEdge => ({
  out: random() < 0.5 ? 1 : -1,
  shift: (random() * 2 - 1) * maxShift
})

export const makeEdges = (cols: number, rows: number, random: Random, maxShift = 0.06): JigsawEdges => ({
  cols,
  rows,
  horizontal: Array.from({ length: Math.max(0, rows - 1) }, () =>
    Array.from({ length: cols }, () => edge(random, maxShift))
  ),
  vertical: Array.from({ length: rows }, () =>
    Array.from({ length: Math.max(0, cols - 1) }, () => edge(random, maxShift))
  )
})

const TabCurves: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
  [0.42, 0, 0.43, 0.05, 0.4, 0.1],
  [0.37, 0.15, 0.32, 0.3, 0.5, 0.3],
  [0.68, 0.3, 0.63, 0.15, 0.6, 0.1],
  [0.57, 0.05, 0.58, 0, 0.64, 0]
]

const TabStart = 0.36

const round = (value: number): number => Math.round(value * 100) / 100

const edgeSegment = (from: JigsawPoint, to: JigsawPoint, side: number, shift: number, depth: number): string => {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (side === 0) {
    return `L${round(to.x)} ${round(to.y)}`
  }
  const at = (along: number, outward: number): string => {
    const t = along + shift
    const o = outward * side * depth
    return `${round(from.x + t * dx + o * dy)} ${round(from.y + t * dy - o * dx)}`
  }
  return [
    `L${at(TabStart, 0)}`,
    ...TabCurves.map(([x1, y1, x2, y2, x, y]) => `C${at(x1, y1)} ${at(x2, y2)} ${at(x, y)}`),
    `L${round(to.x)} ${round(to.y)}`
  ].join(" ")
}

const piecePath = (edges: JigsawEdges, col: number, row: number, cell: number, depth = 1): string => {
  const left = col * cell
  const top = row * cell
  const topLeft = { x: left, y: top }
  const topRight = { x: left + cell, y: top }
  const bottomRight = { x: left + cell, y: top + cell }
  const bottomLeft = { x: left, y: top + cell }
  const above = row > 0 ? edges.horizontal[row - 1]?.[col] : undefined
  const below = row < edges.rows - 1 ? edges.horizontal[row]?.[col] : undefined
  const before = col > 0 ? edges.vertical[row]?.[col - 1] : undefined
  const after = col < edges.cols - 1 ? edges.vertical[row]?.[col] : undefined
  return [
    `M${round(left)} ${round(top)}`,
    edgeSegment(topLeft, topRight, above ? -above.out : 0, above?.shift ?? 0, depth),
    edgeSegment(topRight, bottomRight, after ? after.out : 0, after?.shift ?? 0, depth),
    edgeSegment(bottomRight, bottomLeft, below ? below.out : 0, below ? -below.shift : 0, depth),
    edgeSegment(bottomLeft, topLeft, before ? -before.out : 0, before ? -before.shift : 0, depth),
    "Z"
  ].join(" ")
}

export const makePieces = (edges: JigsawEdges, cell: number, depth = 1): ReadonlyArray<JigsawPiece> =>
  Array.from({ length: edges.cols * edges.rows }, (_, index) => {
    const col = index % edges.cols
    const row = Math.floor(index / edges.cols)
    return { index, col, row, home: { x: col * cell, y: row * cell }, path: piecePath(edges, col, row, cell, depth) }
  })

export const jigsawLayout = (
  pieces: number,
  boardSize: number,
  aspect: number,
  trayShare: number,
  edgeShare: number
): JigsawLayout => {
  const margin = boardSize * edgeShare
  const cell = boardSize / gridSide(pieces)
  const short = boardSize + margin * 2
  const minLong = boardSize + boardSize * trayShare * 2
  if (aspect >= 1) {
    const width = Math.max(minLong, short * aspect)
    return { width, height: short, board: { x: (width - boardSize) / 2, y: margin }, boardSize, cell }
  }
  const height = Math.max(minLong, short / Math.max(aspect, 0.1))
  return { width: short, height, board: { x: margin, y: (height - boardSize) / 2 }, boardSize, cell }
}

const overlap = (x: number, y: number, layout: JigsawLayout): number => {
  const { board, boardSize, cell } = layout
  const width = Math.max(0, Math.min(x + cell, board.x + boardSize) - Math.max(x, board.x))
  const height = Math.max(0, Math.min(y + cell, board.y + boardSize) - Math.max(y, board.y))
  return (width * height) / (cell * cell)
}

const distance = (a: JigsawPoint, b: JigsawPoint): number => Math.hypot(a.x - b.x, a.y - b.y)

export const homeOnTable = (piece: JigsawPiece, layout: JigsawLayout): JigsawPoint => ({
  x: layout.board.x + piece.home.x,
  y: layout.board.y + piece.home.y
})

export const scatterPieces = (
  pieces: ReadonlyArray<JigsawPiece>,
  layout: JigsawLayout,
  random: Random,
  keepAway: number
): ReadonlyArray<JigsawPoint> => {
  const { width, height, cell } = layout
  const step = cell * 0.9
  const spots: Array<{ readonly point: JigsawPoint; readonly score: number }> = []
  for (let y = 0; y <= height - cell + 0.001; y += step) {
    for (let x = 0; x <= width - cell + 0.001; x += step) {
      spots.push({ point: { x, y }, score: overlap(x, y, layout) + random() * 0.05 })
    }
  }
  if (spots.length === 0) {
    spots.push({ point: { x: 0, y: 0 }, score: 0 })
  }
  const ordered = [...spots].sort((a, b) => a.score - b.score)
  const chosen = ordered.slice(0, pieces.length).map((spot) => spot.point)
  while (chosen.length < pieces.length) {
    chosen.push(ordered[chosen.length % ordered.length]?.point ?? { x: 0, y: 0 })
  }
  const jitter = Math.max(0, step - cell * 0.75) / 2
  const placed = shuffle(chosen, random).map((point) => ({
    x: clamp(point.x + (random() * 2 - 1) * jitter, 0, width - cell),
    y: clamp(point.y + (random() * 2 - 1) * jitter, 0, height - cell)
  }))
  for (let index = 0; index < pieces.length; index++) {
    const piece = pieces[index]
    const here = placed[index]
    if (!piece || !here || distance(here, homeOnTable(piece, layout)) >= keepAway) {
      continue
    }
    const swapWith = placed.findIndex((other, otherIndex) => {
      const otherPiece = pieces[otherIndex]
      return (
        otherIndex !== index &&
        otherPiece !== undefined &&
        distance(other, homeOnTable(piece, layout)) >= keepAway &&
        distance(here, homeOnTable(otherPiece, layout)) >= keepAway
      )
    })
    const other = placed[swapWith]
    if (other !== undefined) {
      placed[index] = other
      placed[swapWith] = here
    }
  }
  return placed
}

export const snapsHome = (position: JigsawPoint, home: JigsawPoint, tolerance: number): boolean =>
  distance(position, home) <= tolerance

export const clampToTable = (position: JigsawPoint, layout: JigsawLayout): JigsawPoint => ({
  x: clamp(position.x, 0, layout.width - layout.cell),
  y: clamp(position.y, 0, layout.height - layout.cell)
})
