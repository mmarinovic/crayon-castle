import { randomInt, shuffle } from "./random.ts"
import type { Random } from "./random.ts"

export interface QuiltLevelSpec {
  readonly columns: number
  readonly rows: number
  readonly patches: number
  readonly minCells: number
  readonly spools: number
  readonly givens: number
  readonly links: number
  readonly needFour: boolean
}

export type Link = readonly [number, number]

export interface Quilt {
  readonly columns: number
  readonly rows: number
  readonly cells: ReadonlyArray<number>
  readonly patches: number
  readonly neighbors: ReadonlyArray<ReadonlyArray<number>>
  readonly spools: number
  readonly given: ReadonlyArray<number | null>
  readonly links: ReadonlyArray<Link>
}

export interface Seam {
  readonly a: number
  readonly b: number
  readonly path: string
}

export interface QuiltHint {
  readonly patch: number
  readonly color: number
}

const Attempts = 240
const Strict = 180

const sides = (cell: number, columns: number, rows: number): Array<number> => {
  const column = cell % columns
  const row = Math.floor(cell / columns)
  return [
    column > 0 ? cell - 1 : -1,
    column < columns - 1 ? cell + 1 : -1,
    row > 0 ? cell - columns : -1,
    row < rows - 1 ? cell + columns : -1
  ].filter((other) => other >= 0)
}

const growPatches = (columns: number, rows: number, count: number, random: Random): Array<number> => {
  const total = columns * rows
  const owner = Array.from({ length: total }, () => -1)
  const sizes = Array.from({ length: count }, () => 1)
  shuffle(
    Array.from({ length: total }, (_, index) => index),
    random
  )
    .slice(0, count)
    .forEach((cell, patch) => {
      owner[cell] = patch
    })
  let open = total - count
  while (open > 0) {
    const order = shuffle(
      Array.from({ length: count }, (_, index) => index),
      random
    ).sort((first, second) => (sizes[first] ?? 0) - (sizes[second] ?? 0))
    let grew = false
    for (const patch of order) {
      const edge = owner.flatMap((who, cell) =>
        who === patch ? sides(cell, columns, rows).filter((other) => owner[other] === -1) : []
      )
      if (edge.length > 0) {
        const cell = edge[randomInt(random, 0, edge.length - 1)] ?? 0
        owner[cell] = patch
        sizes[patch] = (sizes[patch] ?? 0) + 1
        open--
        grew = true
        break
      }
    }
    if (!grew) {
      break
    }
  }
  return owner
}

export const neighborsOf = (
  cells: ReadonlyArray<number>,
  columns: number,
  rows: number,
  patches: number
): Array<Array<number>> => {
  const sets = Array.from({ length: patches }, () => new Set<number>())
  cells.forEach((patch, cell) => {
    for (const other of sides(cell, columns, rows)) {
      const next = cells[other] ?? patch
      if (next !== patch) {
        sets[patch]?.add(next)
        sets[next]?.add(patch)
      }
    }
  })
  return sets.map((set) => [...set].sort((first, second) => first - second))
}

const touches = (neighbors: ReadonlyArray<ReadonlyArray<number>>, a: number, b: number): boolean =>
  neighbors[a]?.includes(b) === true

export const solveQuilt = (
  neighbors: ReadonlyArray<ReadonlyArray<number>>,
  spools: number,
  fixed: ReadonlyArray<number | null>,
  links: ReadonlyArray<Link>,
  random?: Random
): Array<number> | null => {
  const count = neighbors.length
  const root = Array.from({ length: count }, (_, index) => index)
  const find = (patch: number): number => {
    let current = patch
    while (root[current] !== current) {
      current = root[current] ?? current
    }
    return current
  }
  for (const [a, b] of links) {
    if (touches(neighbors, a, b)) {
      return null
    }
    root[find(a)] = find(b)
  }
  const colors: Array<number | null> = Array.from({ length: count }, () => null)
  for (let patch = 0; patch < count; patch++) {
    const color = fixed[patch]
    if (color === null || color === undefined) {
      continue
    }
    if (color < 0 || color >= spools) {
      return null
    }
    const group = find(patch)
    const current = colors[group]
    if (current !== null && current !== undefined && current !== color) {
      return null
    }
    colors[group] = color
  }
  const groups = [...new Set(Array.from({ length: count }, (_, index) => find(index)))]
  const touching = new Map<number, Set<number>>(groups.map((group) => [group, new Set<number>()]))
  neighbors.forEach((list, patch) => {
    for (const other of list) {
      const a = find(patch)
      const b = find(other)
      if (a !== b) {
        touching.get(a)?.add(b)
      }
    }
  })
  for (const group of groups) {
    const color = colors[group]
    if (color !== null && color !== undefined) {
      for (const other of touching.get(group) ?? []) {
        if (colors[other] === color) {
          return null
        }
      }
    }
  }
  const order = Array.from({ length: spools }, (_, index) => index)
  const palette = random === undefined ? order : shuffle(order, random)
  const allowed = (group: number, color: number): boolean =>
    [...(touching.get(group) ?? [])].every((other) => colors[other] !== color)
  const open = (): number | null => {
    let best: number | null = null
    let bestOptions = Number.POSITIVE_INFINITY
    for (const group of groups) {
      if (colors[group] !== null) {
        continue
      }
      const options = palette.filter((color) => allowed(group, color)).length
      if (options < bestOptions) {
        best = group
        bestOptions = options
      }
    }
    return best
  }
  const search = (): boolean => {
    const group = open()
    if (group === null) {
      return true
    }
    for (const color of palette) {
      if (allowed(group, color)) {
        colors[group] = color
        if (search()) {
          return true
        }
        colors[group] = null
      }
    }
    return false
  }
  return search() ? Array.from({ length: count }, (_, patch) => colors[find(patch)] ?? 0) : null
}

export const fewestColors = (neighbors: ReadonlyArray<ReadonlyArray<number>>): number => {
  for (let spools = 1; spools <= 4; spools++) {
    if (solveQuilt(neighbors, spools, [], []) !== null) {
      return spools
    }
  }
  return 5
}

const triangleGivens = (neighbors: ReadonlyArray<ReadonlyArray<number>>, random: Random): Array<number> => {
  for (const a of shuffle(
    neighbors.map((_, index) => index),
    random
  )) {
    for (const b of neighbors[a] ?? []) {
      const c = (neighbors[b] ?? []).find((other) => other !== a && touches(neighbors, a, other))
      if (c !== undefined) {
        return [a, b]
      }
    }
  }
  return []
}

const pickLinks = (
  neighbors: ReadonlyArray<ReadonlyArray<number>>,
  solution: ReadonlyArray<number>,
  count: number,
  random: Random
): Array<Link> => {
  const pairs: Array<Link> = []
  neighbors.forEach((_, a) => {
    for (let b = a + 1; b < neighbors.length; b++) {
      if (solution[a] === solution[b] && !touches(neighbors, a, b)) {
        pairs.push([a, b])
      }
    }
  })
  const chosen: Array<Link> = []
  for (const pair of shuffle(pairs, random)) {
    if (chosen.length >= count) {
      break
    }
    if (chosen.every(([a, b]) => a !== pair[0] && a !== pair[1] && b !== pair[0] && b !== pair[1])) {
      chosen.push(pair)
    }
  }
  return chosen
}

export const generateQuilt = (spec: QuiltLevelSpec, random: Random): Quilt => {
  for (let attempt = 0; attempt < Attempts; attempt++) {
    const strict = attempt < Strict
    const cells = growPatches(spec.columns, spec.rows, spec.patches, random)
    const sizes = Array.from({ length: spec.patches }, (_, patch) => cells.filter((owner) => owner === patch).length)
    if (cells.includes(-1) || (strict && sizes.some((size) => size < spec.minCells))) {
      continue
    }
    const neighbors = neighborsOf(cells, spec.columns, spec.rows, spec.patches)
    if (strict && spec.needFour && solveQuilt(neighbors, 3, [], []) !== null) {
      continue
    }
    const spools = strict ? spec.spools : 4
    const solution = solveQuilt(neighbors, spools, [], [], random)
    if (solution === null) {
      continue
    }
    const links = pickLinks(neighbors, solution, spec.links, random)
    if (strict && links.length < spec.links) {
      continue
    }
    const linked = new Set(links.flat())
    const triangle = spec.givens >= 2 ? triangleGivens(neighbors, random) : []
    const special = new Set([...linked, ...triangle])
    const others = shuffle(
      neighbors.map((_, index) => index).filter((patch) => !special.has(patch)),
      random
    )
    const chosen = new Set([...triangle, ...others].slice(0, spec.givens))
    return {
      columns: spec.columns,
      rows: spec.rows,
      cells,
      patches: spec.patches,
      neighbors,
      spools,
      given: neighbors.map((_, patch) => (chosen.has(patch) ? (solution[patch] ?? null) : null)),
      links
    }
  }
  throw new Error("No quilt could be sewn")
}

export const startColors = (quilt: Quilt): Array<number | null> => quilt.given.map((color) => color)

export const clashes = (quilt: Quilt, colors: ReadonlyArray<number | null>): Array<Link> =>
  quilt.neighbors.flatMap((list, a) =>
    list
      .filter((b) => b > a && colors[a] !== null && colors[a] !== undefined && colors[a] === colors[b])
      .map((b): Link => [a, b])
  )

export const brokenLinks = (quilt: Quilt, colors: ReadonlyArray<number | null>): Array<Link> =>
  quilt.links.filter(([a, b]) => {
    const first = colors[a]
    const second = colors[b]
    return first !== null && first !== undefined && second !== null && second !== undefined && first !== second
  })

export const isSewn = (quilt: Quilt, colors: ReadonlyArray<number | null>): boolean =>
  colors.length === quilt.patches &&
  colors.every((color) => color !== null && color !== undefined) &&
  clashes(quilt, colors).length === 0 &&
  brokenLinks(quilt, colors).length === 0

export const isClashing = (quilt: Quilt, colors: ReadonlyArray<number | null>, patch: number): boolean =>
  clashes(quilt, colors).some(([a, b]) => a === patch || b === patch) ||
  brokenLinks(quilt, colors).some(([a, b]) => a === patch || b === patch)

const optionsFor = (quilt: Quilt, colors: ReadonlyArray<number | null>, patch: number): number =>
  Array.from({ length: quilt.spools }, (_, color) => color).filter((color) =>
    (quilt.neighbors[patch] ?? []).every((other) => colors[other] !== color)
  ).length

export const quiltHint = (quilt: Quilt, colors: ReadonlyArray<number | null>): QuiltHint | null => {
  const solution = solveQuilt(quilt.neighbors, quilt.spools, colors, quilt.links)
  if (solution !== null) {
    const open = colors
      .flatMap((color, patch) => (color === null ? [patch] : []))
      .sort((first, second) => optionsFor(quilt, colors, first) - optionsFor(quilt, colors, second))
    const patch = open[0]
    return patch === undefined ? null : { patch, color: solution[patch] ?? 0 }
  }
  const fresh = solveQuilt(quilt.neighbors, quilt.spools, quilt.given, quilt.links)
  if (fresh === null) {
    return null
  }
  const wrong = colors
    .flatMap((color, patch) => (color !== null && color !== fresh[patch] && quilt.given[patch] === null ? [patch] : []))
    .sort((first, second) => Number(isClashing(quilt, colors, second)) - Number(isClashing(quilt, colors, first)))
  const patch = wrong[0]
  return patch === undefined ? null : { patch, color: fresh[patch] ?? 0 }
}

export const seamsOf = (quilt: Quilt): Array<Seam> => {
  const paths = new Map<string, Array<string>>()
  const add = (a: number, b: number, segment: string) => {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`
    paths.set(key, [...(paths.get(key) ?? []), segment])
  }
  quilt.cells.forEach((patch, cell) => {
    const column = cell % quilt.columns
    const row = Math.floor(cell / quilt.columns)
    const right = column < quilt.columns - 1 ? quilt.cells[cell + 1] : undefined
    const below = row < quilt.rows - 1 ? quilt.cells[cell + quilt.columns] : undefined
    if (right !== undefined && right !== patch) {
      add(patch, right, `M${column + 1} ${row}V${row + 1}`)
    }
    if (below !== undefined && below !== patch) {
      add(patch, below, `M${column} ${row + 1}H${column + 1}`)
    }
  })
  return [...paths.entries()].map(([key, segments]) => {
    const [a = 0, b = 0] = key.split("-").map(Number)
    return { a, b, path: segments.join("") }
  })
}

export const patchCenter = (quilt: Quilt, patch: number): readonly [number, number] => {
  const mine = quilt.cells.flatMap((owner, cell) => (owner === patch ? [cell] : []))
  const depth = new Map<number, number>()
  let layer = mine.filter(
    (cell) =>
      sides(cell, quilt.columns, quilt.rows).length < 4 ||
      sides(cell, quilt.columns, quilt.rows).some((other) => quilt.cells[other] !== patch)
  )
  let level = 0
  while (layer.length > 0) {
    for (const cell of layer) {
      depth.set(cell, level)
    }
    level++
    layer = [
      ...new Set(
        layer.flatMap((cell) =>
          sides(cell, quilt.columns, quilt.rows).filter((other) => quilt.cells[other] === patch && !depth.has(other))
        )
      )
    ]
  }
  const meanX = mine.reduce((sum, cell) => sum + (cell % quilt.columns), 0) / Math.max(1, mine.length)
  const meanY = mine.reduce((sum, cell) => sum + Math.floor(cell / quilt.columns), 0) / Math.max(1, mine.length)
  const best = [...mine].sort((first, second) => {
    const deeper = (depth.get(second) ?? 0) - (depth.get(first) ?? 0)
    if (deeper !== 0) {
      return deeper
    }
    return (
      Math.hypot((first % quilt.columns) - meanX, Math.floor(first / quilt.columns) - meanY) -
      Math.hypot((second % quilt.columns) - meanX, Math.floor(second / quilt.columns) - meanY)
    )
  })[0]
  const cell = best ?? 0
  return [(cell % quilt.columns) + 0.5, Math.floor(cell / quilt.columns) + 0.5]
}
