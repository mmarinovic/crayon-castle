import { seededRandom, shuffle } from "./random.ts"
import type { Random } from "./random.ts"
import { clamp } from "./geometry.ts"

export type Block = "red" | "orange" | "yellow" | "green" | "blue" | "purple"

export const Blocks: ReadonlyArray<Block> = ["red", "orange", "yellow", "green", "blue", "purple"]

export interface Structure {
  readonly size: number
  readonly columns: ReadonlyArray<ReadonlyArray<Block>>
}

export type ViewName = "front" | "side" | "top"

export type ViewGrid = ReadonlyArray<ReadonlyArray<Block | null>>

export const emptyStructure = (size: number): Structure => ({
  size,
  columns: Array.from({ length: size * size }, () => [])
})

const cellIndex = (size: number, x: number, z: number): number => z * size + x

export const stackAt = (structure: Structure, x: number, z: number): ReadonlyArray<Block> =>
  structure.columns[cellIndex(structure.size, x, z)] ?? []

export const blockCount = (structure: Structure): number =>
  structure.columns.reduce((total, column) => total + column.length, 0)

const heightOf = (structure: Structure): number => Math.max(0, ...structure.columns.map((column) => column.length))

const range = (count: number): ReadonlyArray<number> => Array.from({ length: count }, (_, index) => index)

const downFrom = (count: number): ReadonlyArray<number> =>
  Array.from({ length: count }, (_, index) => count - 1 - index)

export const frontView = (structure: Structure, height: number): ViewGrid =>
  downFrom(height).map((y) =>
    range(structure.size).map((x) => {
      for (const z of range(structure.size)) {
        const block = stackAt(structure, x, z)[y]
        if (block !== undefined) {
          return block
        }
      }
      return null
    })
  )

export const sideView = (structure: Structure, height: number): ViewGrid =>
  downFrom(height).map((y) =>
    range(structure.size).map((z) => {
      for (const x of downFrom(structure.size)) {
        const block = stackAt(structure, x, z)[y]
        if (block !== undefined) {
          return block
        }
      }
      return null
    })
  )

export const topView = (structure: Structure): ViewGrid =>
  downFrom(structure.size).map((z) => range(structure.size).map((x) => stackAt(structure, x, z).at(-1) ?? null))

export const viewOf = (structure: Structure, view: ViewName, height: number): ViewGrid =>
  view === "front" ? frontView(structure, height) : view === "side" ? sideView(structure, height) : topView(structure)

export const sameView = (a: ViewGrid, b: ViewGrid): boolean =>
  a.length === b.length &&
  a.every((row, y) => row.length === b[y]?.length && row.every((cell, x) => cell === b[y]?.[x]))

export const viewMismatches = (
  have: ViewGrid,
  want: ViewGrid
): ReadonlyArray<{ readonly row: number; readonly col: number }> =>
  want.flatMap((row, y) => row.flatMap((cell, x) => (have[y]?.[x] === cell ? [] : [{ row: y, col: x }])))

export const turn = (structure: Structure): Structure => {
  const n = structure.size
  return {
    size: n,
    columns: range(n * n).map((index) => {
      const x = index % n
      const z = Math.floor(index / n)
      return stackAt(structure, n - 1 - z, x)
    })
  }
}

export const turnBy = (structure: Structure, turns: number): Structure => {
  const steps = ((turns % 4) + 4) % 4
  return range(steps).reduce((current) => turn(current), structure)
}

export const addBlock = (structure: Structure, x: number, z: number, block: Block, maxHeight: number): Structure => {
  const index = cellIndex(structure.size, x, z)
  const column = structure.columns[index] ?? []
  if (column.length >= maxHeight) {
    return structure
  }
  return { ...structure, columns: structure.columns.map((stack, at) => (at === index ? [...stack, block] : stack)) }
}

export const removeBlock = (structure: Structure, x: number, z: number): Structure => {
  const index = cellIndex(structure.size, x, z)
  return { ...structure, columns: structure.columns.map((stack, at) => (at === index ? stack.slice(0, -1) : stack)) }
}

export const matchesViews = (
  built: Structure,
  target: Structure,
  views: ReadonlyArray<ViewName>,
  height: number
): boolean => views.every((view) => sameView(viewOf(built, view, height), viewOf(target, view, height)))

export interface SpinPuzzle {
  readonly kind: "spin"
  readonly structure: Structure
  readonly answer: number
  readonly card: ViewGrid
  readonly height: number
}

interface BuildPuzzle {
  readonly kind: "build"
  readonly target: Structure
  readonly views: ReadonlyArray<ViewName>
  readonly height: number
  readonly palette: ReadonlyArray<Block>
}

export type Tool = Block | "eraser"

export const paintColumn = (structure: Structure, x: number, z: number, tool: Tool, maxHeight: number): Structure =>
  tool === "eraser" ? removeBlock(structure, x, z) : addBlock(structure, x, z, tool, maxHeight)

export const sameColumns = (a: Structure, b: Structure): boolean =>
  JSON.stringify(a.columns) === JSON.stringify(b.columns)

export const snapMatches = (puzzle: SpinPuzzle, turns: number): boolean =>
  sameView(frontView(turnBy(puzzle.structure, turns), puzzle.height), puzzle.card)

const turnsLeft = (answer: number, turns: number): number => (((answer - turns) % 4) + 4) % 4

export const neededTurn = (answer: number, turns: number): "left" | "right" | null => {
  const left = turnsLeft(answer, turns)
  return left === 0 ? null : left === 3 ? "left" : "right"
}

export type NetDirection = "east" | "west" | "north" | "south"

export interface NetCell {
  readonly col: number
  readonly row: number
}

interface NetPuzzle {
  readonly kind: "net"
  readonly cells: ReadonlyArray<NetCell>
  readonly colors: ReadonlyArray<Block>
  readonly marked: number
  readonly answer: number
}

export type TowerPuzzle = SpinPuzzle | BuildPuzzle | NetPuzzle

const randomStructure = (
  random: Random,
  options: { readonly size: number; readonly blocks: number; readonly maxHeight: number; readonly line?: boolean }
): Structure => {
  let structure = emptyStructure(options.size)
  const cells =
    options.line === true
      ? range(options.size).map((x) => ({ x, z: Math.floor(options.size / 2) }))
      : range(options.size * options.size).map((index) => ({
          x: index % options.size,
          z: Math.floor(index / options.size)
        }))
  const colors = shuffle(Blocks, random)
  let placed = 0
  let guard = 0
  while (placed < options.blocks && guard < 400) {
    guard++
    const cell = cells[Math.floor(random() * cells.length)]
    if (cell === undefined) {
      continue
    }
    const stack = stackAt(structure, cell.x, cell.z)
    if (stack.length >= options.maxHeight) {
      continue
    }
    const color = colors[placed % colors.length] ?? "red"
    structure = addBlock(structure, cell.x, cell.z, color, options.maxHeight)
    placed++
  }
  return structure
}

const viewsDiffer = (structure: Structure, height: number): boolean => {
  const views = range(4).map((turns) => frontView(turnBy(structure, turns), height))
  return views.every((view, index) => views.every((other, at) => at === index || !sameView(view, other)))
}

const spinPuzzle = (
  random: Random,
  options: { readonly size: number; readonly blocks: number; readonly maxHeight: number; readonly line?: boolean }
): SpinPuzzle => {
  for (let tries = 0; tries < 200; tries++) {
    const structure = randomStructure(random, options)
    const height = Math.max(1, heightOf(structure))
    if (viewsDiffer(structure, height)) {
      const answer = 1 + Math.floor(random() * 3)
      return { kind: "spin", structure, answer, card: frontView(turnBy(structure, answer), height), height }
    }
  }
  const fallback = addBlock(addBlock(emptyStructure(2), 0, 0, "red", 1), 1, 0, "blue", 1)
  return { kind: "spin", structure: fallback, answer: 2, card: frontView(turnBy(fallback, 2), 1), height: 1 }
}

const buildPuzzle = (
  random: Random,
  options: {
    readonly size: number
    readonly blocks: number
    readonly maxHeight: number
    readonly views: ReadonlyArray<ViewName>
  }
): BuildPuzzle => {
  let target = randomStructure(random, options)
  for (let tries = 0; tries < 60 && blockCount(target) < options.blocks; tries++) {
    target = randomStructure(random, options)
  }
  const used = new Set(Blocks.filter((block) => target.columns.some((column) => column.includes(block))))
  const spare = Blocks.filter((block) => !used.has(block))
  const palette = Blocks.filter((block) => used.has(block) || block === spare[0])
  return { kind: "build", target, views: options.views, height: options.maxHeight, palette }
}

export const CubeNets: ReadonlyArray<ReadonlyArray<NetCell>> = [
  [
    { col: 1, row: 1 },
    { col: 1, row: 0 },
    { col: 0, row: 1 },
    { col: 2, row: 1 },
    { col: 1, row: 2 },
    { col: 1, row: 3 }
  ],
  [
    { col: 1, row: 1 },
    { col: 0, row: 1 },
    { col: 2, row: 1 },
    { col: 3, row: 1 },
    { col: 1, row: 0 },
    { col: 1, row: 2 }
  ],
  [
    { col: 1, row: 1 },
    { col: 0, row: 0 },
    { col: 0, row: 1 },
    { col: 2, row: 1 },
    { col: 3, row: 1 },
    { col: 2, row: 2 }
  ],
  [
    { col: 1, row: 1 },
    { col: 0, row: 1 },
    { col: 1, row: 0 },
    { col: 2, row: 1 },
    { col: 2, row: 2 },
    { col: 3, row: 2 }
  ],
  [
    { col: 1, row: 1 },
    { col: 0, row: 0 },
    { col: 1, row: 0 },
    { col: 2, row: 1 },
    { col: 2, row: 2 },
    { col: 3, row: 2 }
  ]
]

type Vector = readonly [number, number, number]

const negate = (vector: Vector): Vector => [-vector[0], -vector[1], -vector[2]]

const sameVector = (a: Vector, b: Vector): boolean => a[0] === b[0] && a[1] === b[1] && a[2] === b[2]

interface Frame3 {
  readonly normal: Vector
  readonly east: Vector
  readonly north: Vector
}

const Steps: ReadonlyArray<{ readonly direction: NetDirection; readonly col: number; readonly row: number }> = [
  { direction: "east", col: 1, row: 0 },
  { direction: "west", col: -1, row: 0 },
  { direction: "north", col: 0, row: -1 },
  { direction: "south", col: 0, row: 1 }
]

const roll = (frame: Frame3, direction: NetDirection): Frame3 => {
  switch (direction) {
    case "east":
      return { normal: frame.east, east: negate(frame.normal), north: frame.north }
    case "west":
      return { normal: negate(frame.east), east: frame.normal, north: frame.north }
    case "north":
      return { normal: frame.north, east: frame.east, north: negate(frame.normal) }
    case "south":
      return { normal: negate(frame.north), east: frame.east, north: frame.normal }
  }
}

export interface NetLink {
  readonly cell: number
  readonly parent: number | null
  readonly direction: NetDirection | null
}

export const netTree = (cells: ReadonlyArray<NetCell>): ReadonlyArray<NetLink> => {
  const links: Array<NetLink> = [{ cell: 0, parent: null, direction: null }]
  const seen = new Set([0])
  for (let at = 0; at < links.length; at++) {
    const link = links[at]
    const here = link === undefined ? undefined : cells[link.cell]
    if (link === undefined || here === undefined) {
      continue
    }
    for (const step of Steps) {
      const next = cells.findIndex((cell) => cell.col === here.col + step.col && cell.row === here.row + step.row)
      if (next !== -1 && !seen.has(next)) {
        seen.add(next)
        links.push({ cell: next, parent: link.cell, direction: step.direction })
      }
    }
  }
  return links
}

export const foldNormals = (cells: ReadonlyArray<NetCell>): ReadonlyArray<Vector> => {
  const frames = new Map<number, Frame3>([[0, { normal: [0, -1, 0], east: [1, 0, 0], north: [0, 0, -1] }]])
  for (const link of netTree(cells)) {
    const parent = link.parent === null ? undefined : frames.get(link.parent)
    if (parent !== undefined && link.direction !== null) {
      frames.set(link.cell, roll(parent, link.direction))
    }
  }
  return cells.map((_, index) => frames.get(index)?.normal ?? [0, 0, 0])
}

export const oppositeCell = (cells: ReadonlyArray<NetCell>, index: number): number => {
  const normals = foldNormals(cells)
  const normal = normals[index]
  return normal === undefined ? -1 : normals.findIndex((other) => sameVector(other, negate(normal)))
}

const netPuzzle = (random: Random): NetPuzzle => {
  const cells = CubeNets[Math.floor(random() * CubeNets.length)] ?? CubeNets[0] ?? []
  const colors = shuffle(Blocks, random)
  const marked = Math.floor(random() * cells.length)
  return { kind: "net", cells, colors, marked, answer: oppositeCell(cells, marked) }
}

export const TowerLevelCount = 9

export const makeTowerPuzzle = (level: number, round: number, seed: number): TowerPuzzle => {
  const random = seededRandom(seed)
  switch (clamp(level, 1, TowerLevelCount)) {
    case 1:
      return spinPuzzle(random, { size: 2, blocks: 2, maxHeight: 1, line: true })
    case 2:
      return spinPuzzle(random, { size: 2, blocks: 3, maxHeight: 2 })
    case 3:
      return spinPuzzle(random, { size: 3, blocks: 4, maxHeight: 2 })
    case 4:
      return buildPuzzle(random, { size: 2, blocks: 3, maxHeight: 2, views: ["front", "side"] })
    case 5:
      return buildPuzzle(random, { size: 2, blocks: 4, maxHeight: 3, views: ["front", "side"] })
    case 6:
      return buildPuzzle(random, { size: 3, blocks: 5, maxHeight: 2, views: ["front", "side"] })
    case 7:
      return buildPuzzle(random, { size: 3, blocks: 6, maxHeight: 2, views: ["top", "front", "side"] })
    case 8:
      return round % 2 === 1
        ? netPuzzle(random)
        : buildPuzzle(random, { size: 3, blocks: 7, maxHeight: 3, views: ["top", "front", "side"] })
    default:
      return round % 2 === 0
        ? netPuzzle(random)
        : buildPuzzle(random, { size: 3, blocks: 9, maxHeight: 3, views: ["top", "front", "side"] })
  }
}
