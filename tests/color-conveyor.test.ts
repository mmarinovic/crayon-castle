import assert from "node:assert/strict"
import { test } from "bun:test"
import {
  allSlots,
  applyMachine,
  framesOf,
  GateSlot,
  hintFor,
  isFull,
  isSolved,
  LevelCount,
  makePuzzle,
  oopsTrace,
  openSlot,
  pieceMove,
  placePiece,
  plainMarble,
  removeFrom,
  runMachines,
  runMarble,
  sameMarble,
  slotId,
  WhiteMarble
} from "../src/engine/color-conveyor.ts"
import type { Machine } from "../src/engine/color-conveyor.ts"

const dip = (color: "red" | "yellow" | "blue"): Machine => ({ kind: "dip", color })
const dots: Machine = { kind: "dots", color: "blue" }

test("a bath colors the whole marble and washes away its pattern", () => {
  const marble = runMachines(WhiteMarble, [dip("red"), dots, dip("yellow")])
  assert.ok(sameMarble(marble, plainMarble("yellow")))
})

test("order matters: dots before the bath are covered, dots after it stay", () => {
  const dotsFirst = runMachines(WhiteMarble, [dots, dip("yellow")])
  const dotsLast = runMachines(WhiteMarble, [dip("yellow"), dots])
  assert.equal(dotsFirst.left.dots, null)
  assert.equal(dotsLast.left.dots, "blue")
  assert.equal(dotsLast.right.dots, "blue")
  assert.ok(!sameMarble(dotsFirst, dotsLast))
})

test("a cap shields the right half from the next machine only, then pops off", () => {
  const marble = runMachines(WhiteMarble, [dip("red"), { kind: "cap" }, dip("blue"), dots])
  assert.equal(marble.left.color, "blue")
  assert.equal(marble.right.color, "red")
  assert.equal(marble.left.dots, "blue")
  assert.equal(marble.right.dots, "blue")
  assert.equal(marble.capped, false)
})

test("an empty slot keeps the cap on for the next real machine", () => {
  const marble = runMachines(WhiteMarble, [{ kind: "cap" }, null, dip("red")])
  assert.equal(marble.left.color, "red")
  assert.equal(marble.right.color, "white")
})

test("a sensor does not paint", () => {
  assert.ok(sameMarble(applyMachine(WhiteMarble, { kind: "sensor", color: "red" }), WhiteMarble))
})

test("every level makes a puzzle that its own solution solves, and an empty track does not", () => {
  for (let level = 1; level <= LevelCount; level++) {
    for (let seed = 1; seed <= 40; seed++) {
      const puzzle = makePuzzle(level, seed)
      assert.ok(isSolved(puzzle, puzzle.solution), `level ${level} seed ${seed}`)
      assert.ok(!isSolved(puzzle, {}), `level ${level} seed ${seed} empty`)
      assert.ok(puzzle.pieces.length >= Object.keys(puzzle.solution).length)
    }
  }
})

test("levels grow from one bath to a sensor gate with two branches", () => {
  assert.equal(makePuzzle(1, 3).layout.main, 1)
  assert.equal(makePuzzle(1, 3).pieces.length, 2)
  assert.equal(makePuzzle(3, 3).layout.main, 2)
  assert.equal(makePuzzle(7, 3).layout.main, 4)
  assert.equal(makePuzzle(8, 3).layout.branch, 1)
  assert.equal(makePuzzle(9, 3).layout.branch, 2)
  assert.ok(allSlots(makePuzzle(9, 3).layout).includes(GateSlot))
})

test("in a branching level, the gate decides the box and a wrong gate is rejected", () => {
  const puzzle = makePuzzle(8, 11)
  const sensor = puzzle.solution[GateSlot]
  const other = puzzle.pieces.find((piece) => piece.machine.kind === "sensor" && piece.id !== sensor)
  assert.ok(other !== undefined)
  const wrong = placePiece(puzzle.solution, GateSlot, other.id)
  assert.ok(!isSolved(puzzle, wrong))
  const routes = new Set(puzzle.inputs.map((input) => runMarble(puzzle, puzzle.solution, input).route))
  assert.deepEqual([...routes].sort(), ["bottom", "top"])
})

test("swapping the bath after the stamp fails, and the hint points at the first wrong slot", () => {
  const puzzle = makePuzzle(3, 5)
  const first = puzzle.solution[slotId("main", 0)] ?? ""
  const second = puzzle.solution[slotId("main", 1)] ?? ""
  const swapped = { [slotId("main", 0)]: second, [slotId("main", 1)]: first }
  assert.ok(isFull(puzzle, swapped))
  assert.ok(!isSolved(puzzle, swapped))
  assert.deepEqual(hintFor(puzzle, swapped), { slot: slotId("main", 0), piece: first })
  assert.equal(hintFor(puzzle, puzzle.solution), null)
})

test("frames walk each marble from the hopper through every slot to a box or the reject chute", () => {
  const puzzle = makePuzzle(8, 2)
  const frames = framesOf(puzzle, puzzle.solution)
  const first = frames.filter((frame) => frame.marble === 0)
  assert.deepEqual(first[0]?.spot, { at: "hopper" })
  assert.equal(first[1]?.spot.at, "gate")
  assert.equal(first.at(-1)?.spot.at, "box")
  const rejected = framesOf(puzzle, {})
  assert.ok(rejected.some((frame) => frame.spot.at === "reject"))
})

test("placing moves a piece and fills the first open slot that fits", () => {
  const puzzle = makePuzzle(9, 4)
  const sensor = puzzle.pieces.find((piece) => piece.machine.kind === "sensor")
  const stamp = puzzle.pieces.find((piece) => piece.machine.kind !== "sensor")
  assert.ok(sensor !== undefined && stamp !== undefined)
  assert.equal(openSlot(puzzle, {}, sensor.machine, null), GateSlot)
  assert.equal(openSlot(puzzle, {}, stamp.machine, GateSlot), slotId("top", 0))
  const once = placePiece({}, slotId("top", 0), stamp.id)
  const moved = placePiece(once, slotId("top", 1), stamp.id)
  assert.deepEqual(moved, { [slotId("top", 1)]: stamp.id })
  assert.deepEqual(removeFrom(moved, slotId("top", 1)), {})
})

test("tapping a piece takes it out if placed, else drops it in the picked slot or the first open one", () => {
  const puzzle = makePuzzle(9, 4)
  const sensor = puzzle.pieces.find((piece) => piece.machine.kind === "sensor")
  const stamp = puzzle.pieces.find((piece) => piece.machine.kind !== "sensor")
  assert.ok(sensor !== undefined && stamp !== undefined)
  assert.equal(pieceMove(puzzle, {}, "nope", null), null)
  assert.deepEqual(pieceMove(puzzle, {}, sensor.id, null), { kind: "place", slot: GateSlot })
  assert.deepEqual(pieceMove(puzzle, {}, stamp.id, slotId("top", 1)), { kind: "place", slot: slotId("top", 1) })
  assert.deepEqual(pieceMove(puzzle, {}, stamp.id, GateSlot), { kind: "place", slot: slotId("top", 0) })
  assert.deepEqual(pieceMove(puzzle, { [slotId("top", 1)]: stamp.id }, stamp.id, null), {
    kind: "remove",
    slot: slotId("top", 1)
  })
})

test("after a wrong run the trace shows how the first failing marble looked at each placed machine", () => {
  const puzzle = makePuzzle(3, 5)
  const first = puzzle.solution[slotId("main", 0)] ?? ""
  const second = puzzle.solution[slotId("main", 1)] ?? ""
  const swapped = { [slotId("main", 0)]: second, [slotId("main", 1)]: first }
  const trace = oopsTrace(puzzle, swapped)
  assert.deepEqual(Object.keys(trace).sort(), [slotId("main", 0), slotId("main", 1)])
})
