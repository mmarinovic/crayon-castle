export type Dir = 0 | 1 | 2 | 3

export const North: Dir = 0
export const East: Dir = 1
export const South: Dir = 2
export const West: Dir = 3

export const Red = 1
export const Green = 2
export const Blue = 4
export const White = 7

type PieceKind = "lamp" | "mirror" | "splitter" | "prism" | "filter" | "shutter" | "wall" | "gem"

export interface Piece {
  readonly kind: PieceKind
  readonly x: number
  readonly y: number
  readonly dir?: Dir
  readonly color?: number
  readonly options?: ReadonlyArray<number>
  readonly start?: number
}

export interface Board {
  readonly cols: number
  readonly rows: number
  readonly pieces: ReadonlyArray<Piece>
}

interface HalfBeam {
  readonly x: number
  readonly y: number
  readonly side: Dir
  readonly color: number
}

export interface Trace {
  readonly halves: ReadonlyArray<HalfBeam>
  readonly gems: ReadonlyArray<number>
}

export interface Variant {
  readonly turn: boolean
  readonly flipX: boolean
  readonly flipY: boolean
  readonly colors: readonly [number, number, number]
}

const dx = [0, 1, 0, -1] as const
const dy = [-1, 0, 1, 0] as const
const slash: ReadonlyArray<Dir> = [East, North, West, South]
const backslash: ReadonlyArray<Dir> = [West, South, East, North]

const opposites: readonly [Dir, Dir, Dir, Dir] = [South, West, North, East]
const lefts: readonly [Dir, Dir, Dir, Dir] = [West, North, East, South]
const rights: readonly [Dir, Dir, Dir, Dir] = [East, South, West, North]

const opposite = (dir: Dir): Dir => opposites[dir]
const turnLeft = (dir: Dir): Dir => lefts[dir]
const turnRight = (dir: Dir): Dir => rights[dir]

export const reflect = (dir: Dir, tilt: number): Dir => (tilt === 0 ? slash[dir] : backslash[dir]) ?? dir

const stateCount = (piece: Piece): number => {
  switch (piece.kind) {
    case "mirror":
    case "splitter":
    case "shutter":
      return 2
    case "filter":
      return Math.max(1, piece.options?.length ?? 1)
    default:
      return 1
  }
}

export const isTappable = (piece: Piece): boolean => stateCount(piece) > 1

export const startStates = (board: Board): ReadonlyArray<number> =>
  board.pieces.map((piece) => (isTappable(piece) ? (piece.start ?? 0) % stateCount(piece) : 0))

export const tapPiece = (board: Board, states: ReadonlyArray<number>, index: number): ReadonlyArray<number> => {
  const piece = board.pieces[index]
  if (piece === undefined || !isTappable(piece)) {
    return states
  }
  return states.map((state, at) => (at === index ? (state + 1) % stateCount(piece) : state))
}

export const filterColor = (piece: Piece, state: number): number => piece.options?.[state] ?? piece.color ?? White

export const lightBits = (light: number): ReadonlyArray<number> =>
  [Red, Green, Blue].filter((bit) => (light & bit) !== 0)

const exitsOf = (piece: Piece | undefined, state: number, dir: Dir, light: number): ReadonlyArray<[Dir, number]> => {
  if (piece === undefined) {
    return [[dir, light]]
  }
  switch (piece.kind) {
    case "mirror":
      return [[reflect(dir, state), light]]
    case "splitter":
      return [
        [dir, light],
        [reflect(dir, state), light]
      ]
    case "prism":
      return lightBits(light).map((bit): [Dir, number] => [
        bit === Red ? turnLeft(dir) : bit === Blue ? turnRight(dir) : dir,
        bit
      ])
    case "filter": {
      const passed = light & filterColor(piece, state)
      return passed === 0 ? [] : [[dir, passed]]
    }
    case "shutter":
      return state === 0 ? [[dir, light]] : []
    default:
      return []
  }
}

export const trace = (board: Board, states: ReadonlyArray<number>): Trace => {
  const at = new Map<string, number>()
  board.pieces.forEach((piece, index) => at.set(`${piece.x},${piece.y}`, index))
  const gems = board.pieces.map(() => 0)
  const halves = new Map<string, HalfBeam>()
  const seen = new Set<string>()
  const queue: Array<{ x: number; y: number; dir: Dir; light: number }> = []
  const addHalf = (x: number, y: number, side: Dir, color: number) => {
    halves.set(`${x},${y},${side},${color}`, { x, y, side, color })
  }
  const send = (x: number, y: number, dir: Dir, light: number) => {
    addHalf(x, y, dir, light)
    const nx = x + dx[dir]
    const ny = y + dy[dir]
    if (nx < 0 || ny < 0 || nx >= board.cols || ny >= board.rows) {
      return
    }
    queue.push({ x: nx, y: ny, dir, light })
  }
  board.pieces.forEach((piece) => {
    if (piece.kind === "lamp") {
      send(piece.x, piece.y, piece.dir ?? East, piece.color ?? White)
    }
  })
  while (queue.length > 0) {
    const beam = queue.shift()
    if (beam === undefined) {
      break
    }
    const key = `${beam.x},${beam.y},${beam.dir},${beam.light}`
    if (seen.has(key)) {
      continue
    }
    seen.add(key)
    addHalf(beam.x, beam.y, opposite(beam.dir), beam.light)
    const index = at.get(`${beam.x},${beam.y}`)
    const piece = index === undefined ? undefined : board.pieces[index]
    if (piece !== undefined && index !== undefined && piece.kind === "gem") {
      gems[index] = (gems[index] ?? 0) | beam.light
      continue
    }
    for (const [dir, light] of exitsOf(piece, index === undefined ? 0 : (states[index] ?? 0), beam.dir, beam.light)) {
      send(beam.x, beam.y, dir, light)
    }
  }
  return { halves: [...halves.values()], gems }
}

export const gemIndexes = (board: Board): ReadonlyArray<number> =>
  board.pieces.flatMap((piece, index) => (piece.kind === "gem" ? [index] : []))

export const isGemLit = (board: Board, lit: Trace, index: number): boolean =>
  board.pieces[index]?.kind === "gem" && lit.gems[index] === board.pieces[index]?.color

export const isSolved = (board: Board, states: ReadonlyArray<number>): boolean => {
  const lit = trace(board, states)
  return gemIndexes(board).every((index) => isGemLit(board, lit, index))
}

const tapsBetween = (piece: Piece, from: number, to: number): number => {
  const count = stateCount(piece)
  return (((to - from) % count) + count) % count
}

export const solutions = (board: Board): ReadonlyArray<ReadonlyArray<number>> => {
  const tappable = board.pieces.flatMap((piece, index) => (isTappable(piece) ? [index] : []))
  const base = board.pieces.map(() => 0)
  const found: Array<ReadonlyArray<number>> = []
  const visit = (depth: number, states: Array<number>) => {
    if (depth === tappable.length) {
      if (isSolved(board, states)) {
        found.push([...states])
      }
      return
    }
    const index = tappable[depth] ?? 0
    const piece = board.pieces[index]
    for (let state = 0; state < (piece === undefined ? 1 : stateCount(piece)); state++) {
      states[index] = state
      visit(depth + 1, states)
    }
    states[index] = 0
  }
  visit(0, base)
  return found
}

const tapsTo = (board: Board, from: ReadonlyArray<number>, to: ReadonlyArray<number>): number =>
  board.pieces.reduce((sum, piece, index) => sum + tapsBetween(piece, from[index] ?? 0, to[index] ?? 0), 0)

export const fewestTaps = (board: Board, from: ReadonlyArray<number>): number => {
  const all = solutions(board)
  return all.length === 0 ? 0 : Math.min(...all.map((solution) => tapsTo(board, from, solution)))
}

export const hintPiece = (board: Board, states: ReadonlyArray<number>): number | null => {
  const all = solutions(board)
  if (all.length === 0 || isSolved(board, states)) {
    return null
  }
  const nearest = all.reduce((best, solution) =>
    tapsTo(board, states, solution) < tapsTo(board, states, best) ? solution : best
  )
  const index = board.pieces.findIndex((_, at) => (nearest[at] ?? 0) !== (states[at] ?? 0))
  return index < 0 ? null : index
}

const permuteLight = (light: number, colors: readonly [number, number, number]): number =>
  ((light & Red) !== 0 ? colors[0] : 0) |
  ((light & Green) !== 0 ? colors[1] : 0) |
  ((light & Blue) !== 0 ? colors[2] : 0)

const moveDir = (dir: Dir, variant: Variant): Dir => {
  let out = variant.turn ? opposite(dir) : dir
  if (variant.flipX && (out === East || out === West)) {
    out = opposite(out)
  }
  if (variant.flipY && (out === North || out === South)) {
    out = opposite(out)
  }
  return out
}

export const IdentityVariant: Variant = { turn: false, flipX: false, flipY: false, colors: [Red, Green, Blue] }

export const variantsFor = (board: Board): ReadonlyArray<Variant> => {
  const prism = board.pieces.some((piece) => piece.kind === "prism")
  const palettes: ReadonlyArray<readonly [number, number, number]> = prism
    ? [[Red, Green, Blue]]
    : [
        [Red, Green, Blue],
        [Green, Blue, Red],
        [Blue, Red, Green],
        [Red, Blue, Green],
        [Blue, Green, Red],
        [Green, Red, Blue]
      ]
  const flips: ReadonlyArray<readonly [boolean, boolean]> = [
    [false, false],
    [true, false],
    [false, true],
    [true, true]
  ]
  return palettes.flatMap((colors) =>
    flips.flatMap(([flipX, flipY]) =>
      [false, true].map((turn): Variant => {
        const mirrored = flipX !== flipY
        return { turn, flipX, flipY, colors: prism && mirrored ? [Blue, Green, Red] : colors }
      })
    )
  )
}

export const applyVariant = (board: Board, variant: Variant): Board => {
  const mirrored = variant.flipX !== variant.flipY
  const mapX = (x: number) => (variant.turn !== variant.flipX ? board.cols - 1 - x : x)
  const mapY = (y: number) => (variant.turn !== variant.flipY ? board.rows - 1 - y : y)
  return {
    cols: board.cols,
    rows: board.rows,
    pieces: board.pieces.map((piece) => {
      const moved: Piece = { ...piece, x: mapX(piece.x), y: mapY(piece.y) }
      const withDir: Piece = piece.dir === undefined ? moved : { ...moved, dir: moveDir(piece.dir, variant) }
      const withColor: Piece =
        piece.color === undefined ? withDir : { ...withDir, color: permuteLight(piece.color, variant.colors) }
      const withOptions: Piece =
        piece.options === undefined
          ? withColor
          : { ...withColor, options: piece.options.map((light) => permuteLight(light, variant.colors)) }
      return mirrored && (piece.kind === "mirror" || piece.kind === "splitter")
        ? { ...withOptions, start: 1 - ((piece.start ?? 0) % 2) }
        : withOptions
    })
  }
}

export const lightName = (light: number): "red" | "green" | "blue" | "yellow" | "magenta" | "cyan" | "white" | "dark" =>
  (({ 0: "dark", 1: "red", 2: "green", 3: "yellow", 4: "blue", 5: "magenta", 6: "cyan", 7: "white" }) as const)[
    light & White
  ] ?? "dark"
