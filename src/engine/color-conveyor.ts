import { Array as Arr } from "effect"
import { seededRandom, shuffle } from "./random.ts"
import type { Random } from "./random.ts"
import { clamp } from "./geometry.ts"

export type Paint = "red" | "yellow" | "blue" | "green" | "orange" | "purple" | "pink" | "white"

const BathPaints: Arr.NonEmptyReadonlyArray<Paint> = ["red", "yellow", "blue", "green", "orange", "purple", "pink"]
const StampPaints: Arr.NonEmptyReadonlyArray<Paint> = ["white", "yellow", "blue", "red", "green", "pink", "purple"]
const StreamPaints: ReadonlyArray<Paint> = ["red", "blue", "yellow", "green"]

export type Machine =
  | { readonly kind: "dip"; readonly color: Paint }
  | { readonly kind: "dots"; readonly color: Paint }
  | { readonly kind: "stripes"; readonly color: Paint }
  | { readonly kind: "cap" }
  | { readonly kind: "sensor"; readonly color: Paint }

export interface Half {
  readonly color: Paint
  readonly dots: Paint | null
  readonly stripes: Paint | null
}

export interface Marble {
  readonly left: Half
  readonly right: Half
  readonly capped: boolean
}

export type Lane = "main" | "top" | "bottom"
export type Route = "out" | "top" | "bottom"

export interface Layout {
  readonly main: number
  readonly branch: number
}

interface Piece {
  readonly id: string
  readonly machine: Machine
}

export type Placement = Readonly<Record<string, string>>

export interface Puzzle {
  readonly level: number
  readonly layout: Layout
  readonly inputs: ReadonlyArray<Marble>
  readonly targets: Readonly<Partial<Record<Route, Marble>>>
  readonly pieces: ReadonlyArray<Piece>
  readonly solution: Placement
}

export type Spot =
  | { readonly at: "hopper" }
  | { readonly at: "slot"; readonly slot: string }
  | { readonly at: "gate" }
  | { readonly at: "box"; readonly route: Route }
  | { readonly at: "reject"; readonly route: Route }

export interface Frame {
  readonly marble: number
  readonly spot: Spot
  readonly state: Marble
  readonly changed: boolean
}

export interface MarbleRun {
  readonly route: Route
  readonly final: Marble
  readonly ok: boolean
  readonly trail: ReadonlyArray<{ readonly slot: string; readonly state: Marble }>
}

export const GateSlot = "gate"

export const slotId = (lane: Lane, index: number): string => `${lane}-${index}`

const plainHalf = (color: Paint): Half => ({ color, dots: null, stripes: null })

export const plainMarble = (color: Paint): Marble => ({
  left: plainHalf(color),
  right: plainHalf(color),
  capped: false
})

export const WhiteMarble = plainMarble("white")

export const hasGate = (layout: Layout): boolean => layout.branch > 0

export const laneSlots = (layout: Layout, lane: Lane): ReadonlyArray<string> =>
  Array.from({ length: lane === "main" ? layout.main : layout.branch }, (_, index) => slotId(lane, index))

export const allSlots = (layout: Layout): ReadonlyArray<string> =>
  hasGate(layout)
    ? [...laneSlots(layout, "main"), GateSlot, ...laneSlots(layout, "top"), ...laneSlots(layout, "bottom")]
    : laneSlots(layout, "main")

const fitsSlot = (machine: Machine, slot: string): boolean => (slot === GateSlot) === (machine.kind === "sensor")

const paintHalf = (half: Half, machine: Machine): Half => {
  switch (machine.kind) {
    case "dip":
      return plainHalf(machine.color)
    case "dots":
      return { ...half, dots: machine.color }
    case "stripes":
      return { ...half, stripes: machine.color }
    default:
      return half
  }
}

export const applyMachine = (marble: Marble, machine: Machine | null): Marble => {
  if (machine === null || machine.kind === "sensor") {
    return marble
  }
  if (machine.kind === "cap") {
    return { ...marble, capped: true }
  }
  return {
    left: paintHalf(marble.left, machine),
    right: marble.capped ? marble.right : paintHalf(marble.right, machine),
    capped: false
  }
}

export const runMachines = (marble: Marble, machines: ReadonlyArray<Machine | null>): Marble =>
  machines.reduce(applyMachine, marble)

const sameHalf = (a: Half, b: Half): boolean => a.color === b.color && a.dots === b.dots && a.stripes === b.stripes

export const sameMarble = (a: Marble, b: Marble): boolean => sameHalf(a.left, b.left) && sameHalf(a.right, b.right)

export const machineAt = (puzzle: Puzzle, placement: Placement, slot: string): Machine | null => {
  const id = placement[slot]
  return id === undefined ? null : (puzzle.pieces.find((piece) => piece.id === id)?.machine ?? null)
}

const routeOf = (layout: Layout, gate: Machine | null, marble: Marble): Route =>
  !hasGate(layout)
    ? "out"
    : gate !== null && gate.kind === "sensor" && gate.color === marble.left.color
      ? "top"
      : "bottom"

export const runMarble = (puzzle: Puzzle, placement: Placement, input: Marble): MarbleRun => {
  const layout = puzzle.layout
  const trail: Array<{ slot: string; state: Marble }> = []
  const through = (marble: Marble, slots: ReadonlyArray<string>): Marble =>
    slots.reduce((state, slot) => {
      const next = applyMachine(state, machineAt(puzzle, placement, slot))
      trail.push({ slot, state: next })
      return next
    }, marble)
  const afterMain = through(input, laneSlots(layout, "main"))
  const route = routeOf(layout, machineAt(puzzle, placement, GateSlot), afterMain)
  const final = route === "out" ? afterMain : through(afterMain, laneSlots(layout, route))
  const target = puzzle.targets[route]
  return { route, final, ok: target !== undefined && sameMarble(final, target), trail }
}

const runAll = (puzzle: Puzzle, placement: Placement): ReadonlyArray<MarbleRun> =>
  puzzle.inputs.map((input) => runMarble(puzzle, placement, input))

export const isSolved = (puzzle: Puzzle, placement: Placement): boolean =>
  runAll(puzzle, placement).every((run) => run.ok)

export const isFull = (puzzle: Puzzle, placement: Placement): boolean =>
  allSlots(puzzle.layout).every((slot) => placement[slot] !== undefined)

const firstWrongRun = (puzzle: Puzzle, placement: Placement): number => {
  const index = runAll(puzzle, placement).findIndex((run) => !run.ok)
  return index === -1 ? 0 : index
}

export const framesOf = (puzzle: Puzzle, placement: Placement): ReadonlyArray<Frame> =>
  puzzle.inputs.flatMap((input, marble) => {
    const run = runMarble(puzzle, placement, input)
    const layout = puzzle.layout
    const mainCount = layout.main
    const frames: Array<Frame> = [{ marble, spot: { at: "hopper" }, state: input, changed: false }]
    let previous = input
    run.trail.forEach((step, index) => {
      if (hasGate(layout) && index === mainCount) {
        frames.push({ marble, spot: { at: "gate" }, state: previous, changed: false })
      }
      frames.push({
        marble,
        spot: { at: "slot", slot: step.slot },
        state: step.state,
        changed: machineAt(puzzle, placement, step.slot) !== null
      })
      previous = step.state
    })
    if (hasGate(layout) && run.trail.length === mainCount) {
      frames.push({ marble, spot: { at: "gate" }, state: previous, changed: false })
    }
    frames.push({
      marble,
      spot: run.ok ? { at: "box", route: run.route } : { at: "reject", route: run.route },
      state: run.final,
      changed: false
    })
    return frames
  })

export const hintFor = (
  puzzle: Puzzle,
  placement: Placement
): { readonly slot: string; readonly piece: string | null } | null => {
  for (const slot of allSlots(puzzle.layout)) {
    const want = puzzle.solution[slot]
    const have = placement[slot]
    const wantMachine = want === undefined ? null : machineAt(puzzle, puzzle.solution, slot)
    const haveMachine = have === undefined ? null : machineAt(puzzle, placement, slot)
    if (JSON.stringify(wantMachine) !== JSON.stringify(haveMachine)) {
      const free = puzzle.pieces.find(
        (piece) =>
          JSON.stringify(piece.machine) === JSON.stringify(wantMachine) &&
          !Object.entries(placement).some(([other, id]) => id === piece.id && other !== slot)
      )
      const elsewhere = puzzle.pieces.find((piece) => JSON.stringify(piece.machine) === JSON.stringify(wantMachine))
      return { slot, piece: wantMachine === null ? null : ((free ?? elsewhere)?.id ?? null) }
    }
  }
  return null
}

export const placePiece = (placement: Placement, slot: string, piece: string): Placement => {
  const kept = Object.entries(placement).filter(([other, id]) => id !== piece && other !== slot)
  return Object.fromEntries([...kept, [slot, piece]])
}

export const removeFrom = (placement: Placement, slot: string): Placement =>
  Object.fromEntries(Object.entries(placement).filter(([other]) => other !== slot))

export const openSlot = (
  puzzle: Puzzle,
  placement: Placement,
  machine: Machine,
  preferred: string | null
): string | null => {
  if (preferred !== null && placement[preferred] === undefined && fitsSlot(machine, preferred)) {
    return preferred
  }
  return allSlots(puzzle.layout).find((slot) => placement[slot] === undefined && fitsSlot(machine, slot)) ?? null
}

export type PieceMove =
  { readonly kind: "remove"; readonly slot: string } | { readonly kind: "place"; readonly slot: string }

export const pieceMove = (
  puzzle: Puzzle,
  placement: Placement,
  piece: string,
  selected: string | null
): PieceMove | null => {
  const machine = puzzle.pieces.find((candidate) => candidate.id === piece)?.machine
  if (machine === undefined) {
    return null
  }
  const placedAt = Object.entries(placement).find(([, id]) => id === piece)?.[0]
  if (placedAt !== undefined) {
    return { kind: "remove", slot: placedAt }
  }
  const target =
    selected !== null && allSlots(puzzle.layout).includes(selected) && fitsSlot(machine, selected)
      ? selected
      : openSlot(puzzle, placement, machine, null)
  return target === null ? null : { kind: "place", slot: target }
}

export const oopsTrace = (puzzle: Puzzle, placement: Placement): Readonly<Record<string, Marble>> => {
  const input = puzzle.inputs[firstWrongRun(puzzle, placement)]
  if (input === undefined) {
    return {}
  }
  const run = runMarble(puzzle, placement, input)
  return Object.fromEntries(
    run.trail.filter((step) => placement[step.slot] !== undefined).map((step) => [step.slot, step.state])
  )
}

const pick = <A>(items: Arr.NonEmptyReadonlyArray<A>, random: Random, avoid: ReadonlyArray<A> = []): A => {
  const allowed = items.filter((item) => !avoid.includes(item))
  const pool = Arr.isReadonlyArrayNonEmpty(allowed) ? allowed : items
  return pool[Math.floor(random() * pool.length)] ?? pool[0]
}

const stamp = (kind: "dots" | "stripes", color: Paint): Machine => ({ kind, color })

interface Plan {
  readonly layout: Layout
  readonly inputs: ReadonlyArray<Marble>
  readonly program: Readonly<Record<string, Machine>>
  readonly decoys: ReadonlyArray<Machine>
}

const straightPlan = (machines: ReadonlyArray<Machine>, slots: number, decoys: ReadonlyArray<Machine>): Plan => ({
  layout: { main: slots, branch: 0 },
  inputs: [WhiteMarble],
  program: Object.fromEntries(machines.map((machine, index) => [slotId("main", index), machine])),
  decoys
})

const decoyDip = (random: Random, used: ReadonlyArray<Paint>): Machine => ({
  kind: "dip",
  color: pick(BathPaints, random, used)
})

const planFor = (level: number, random: Random): Plan => {
  const base = pick(BathPaints, random)
  const second = pick(BathPaints, random, [base])
  const dotColor = pick(StampPaints, random, [base, second])
  const stripeColor = pick(StampPaints, random, [base, second, dotColor])
  switch (level) {
    case 1:
      return straightPlan([{ kind: "dip", color: base }], 1, [decoyDip(random, [base])])
    case 2: {
      const decoy = pick(BathPaints, random, [base])
      return straightPlan([{ kind: "dip", color: base }], 1, [
        { kind: "dip", color: decoy },
        decoyDip(random, [base, decoy])
      ])
    }
    case 3:
      return straightPlan([{ kind: "dip", color: base }, stamp("dots", dotColor)], 2, [])
    case 4:
      return straightPlan([{ kind: "dip", color: base }, stamp(random() < 0.5 ? "dots" : "stripes", dotColor)], 2, [
        decoyDip(random, [base])
      ])
    case 5:
      return straightPlan([{ kind: "dip", color: base }, stamp("stripes", stripeColor), stamp("dots", dotColor)], 3, [
        decoyDip(random, [base])
      ])
    case 6:
      return straightPlan([{ kind: "dip", color: base }, { kind: "cap" }, { kind: "dip", color: second }], 3, [
        decoyDip(random, [base, second])
      ])
    case 7:
      return random() < 0.5
        ? straightPlan(
            [{ kind: "dip", color: base }, { kind: "cap" }, { kind: "dip", color: second }, stamp("dots", dotColor)],
            4,
            [stamp("stripes", stripeColor)]
          )
        : straightPlan(
            [{ kind: "dip", color: base }, stamp("dots", dotColor), { kind: "cap" }, { kind: "dip", color: second }],
            4,
            [decoyDip(random, [base, second])]
          )
    default:
      return gatePlan(level, random)
  }
}

const gatePlan = (level: number, random: Random): Plan => {
  const [first, other] = shuffle(StreamPaints, random)
  const up = first ?? "red"
  const down = other ?? "blue"
  const stampOptions = StampPaints.filter((color) => color !== up && color !== down)
  const [topColor, bottomColor, spare] = shuffle(stampOptions, random)
  const topKind = random() < 0.5 ? "dots" : "stripes"
  const otherKind = topKind === "dots" ? "stripes" : "dots"
  const topStamp = stamp(topKind, topColor ?? "white")
  const bottomStamp = stamp(otherKind, bottomColor ?? "pink")
  const inputs = shuffle([up, down, up, down], random).map(plainMarble)
  const upSensor: Machine = { kind: "sensor", color: up }
  const downSensor: Machine = { kind: "sensor", color: down }
  if (level === 8) {
    return {
      layout: { main: 0, branch: 1 },
      inputs,
      program: { [GateSlot]: upSensor, [slotId("top", 0)]: topStamp, [slotId("bottom", 0)]: bottomStamp },
      decoys: [downSensor]
    }
  }
  const extra = stamp(topKind, spare ?? "white")
  return {
    layout: { main: 0, branch: 2 },
    inputs,
    program: {
      [GateSlot]: upSensor,
      [slotId("top", 0)]: { kind: "cap" },
      [slotId("top", 1)]: topStamp,
      [slotId("bottom", 0)]: bottomStamp,
      [slotId("bottom", 1)]: extra
    },
    decoys: [downSensor, stamp(otherKind, topColor ?? "white")]
  }
}

export const LevelCount = 9

export const makePuzzle = (level: number, seed: number): Puzzle => {
  const random = seededRandom(seed)
  const plan = planFor(clamp(level, 1, LevelCount), random)
  const solutionPieces = Object.entries(plan.program).map(([slot, machine], index) => ({
    slot,
    piece: { id: `piece-${index}`, machine }
  }))
  const decoyPieces = plan.decoys.map((machine, index) => ({ id: `piece-${solutionPieces.length + index}`, machine }))
  const pieces = shuffle([...solutionPieces.map((entry) => entry.piece), ...decoyPieces], random)
  const solution: Placement = Object.fromEntries(solutionPieces.map((entry) => [entry.slot, entry.piece.id]))
  const partial: Omit<Puzzle, "targets"> = { level, layout: plan.layout, inputs: plan.inputs, pieces, solution }
  const probe: Puzzle = { ...partial, targets: {} }
  const targets: Partial<Record<Route, Marble>> = {}
  for (const input of plan.inputs) {
    const run = runMarble(probe, solution, input)
    targets[run.route] = run.final
  }
  return { ...partial, targets }
}
