import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { DesignNames, MosaicDesigns, ShapeGlass, TanGlass, findDesign } from "../src/constants/shape-mosaic.ts"
import { seededRandom } from "../src/engine/random.ts"
import {
  FreeShapes,
  areaOf,
  dealPieces,
  designWindow,
  dropOnBoard,
  giveHint,
  hintFor,
  isComplete,
  land,
  openSlotList,
  pickDesign,
  placedPanes,
  recolorPiece,
  turnOnBoard,
  withPose,
  flipPose,
  insideRegion,
  isCovered,
  openSlots,
  overlaps,
  poseVertices,
  samePoints,
  shapeArea,
  slotsOf,
  snapFree,
  snapToRegion,
  snapToSlot,
  turnPose
} from "../src/engine/shape-mosaic.ts"
import type { DropRules, MosaicBoard, MosaicPiece, MosaicPlay, Pose } from "../src/engine/shape-mosaic.ts"

const slotsFor = (name: (typeof DesignNames)[number]): ReadonlyArray<Pose> => {
  const design = findDesign(name)
  assert.ok(design)
  return slotsOf(design.pieces)
}

test("pattern blocks keep their classic areas", () => {
  assert.ok(Math.abs(shapeArea("hexagon") - 6 * shapeArea("triangle")) < 1e-9)
  assert.ok(Math.abs(shapeArea("trapezoid") - 3 * shapeArea("triangle")) < 1e-9)
  assert.ok(Math.abs(shapeArea("rhombus") - 2 * shapeArea("triangle")) < 1e-9)
  const tangram = [
    "tanLarge",
    "tanLarge",
    "tanMedium",
    "tanSmall",
    "tanSmall",
    "tanSquare",
    "tanParallelogram"
  ] as const
  assert.ok(Math.abs(tangram.reduce((total, shape) => total + shapeArea(shape), 0) - 16) < 1e-9)
})

test("every design resolves into pieces that sit side by side without overlapping", () => {
  for (const design of MosaicDesigns) {
    const slots = slotsOf(design.pieces)
    assert.equal(slots.length, design.pieces.length, design.name)
    slots.forEach((slot, index) => {
      const target = design.pieces[index]
      assert.ok(target)
      assert.ok(samePoints(poseVertices(slot), target.points, 1e-4), design.name)
      slots.forEach((other, otherIndex) => {
        if (otherIndex > index) {
          assert.ok(!overlaps(poseVertices(slot), poseVertices(other)), `${design.name} ${index} ${otherIndex}`)
        }
      })
    })
  }
})

test("every level lists designs that exist, from outlines with lines to silhouettes", () => {
  const levels = AppConfig.shapeMosaic.levels
  assert.equal(levels.length, AppConfig.shapeMosaic.ladder.maxLevel)
  for (const level of levels) {
    for (const name of level.designs) {
      assert.ok(DesignNames.includes(name))
    }
  }
  assert.equal(levels[0]?.lines, "all")
  assert.equal(levels.at(-1)?.lines, "none")
})

test("turning four quarter turns or flipping twice gives the same piece back", () => {
  const pose: Pose = { shape: "tanParallelogram", x: 1, y: 2, turn: 0, flip: false }
  const around = [0, 1, 2, 3, 4, 5, 6, 7].reduce((current) => turnPose(current, 45), pose)
  assert.ok(samePoints(poseVertices(around), poseVertices(pose)))
  assert.ok(samePoints(poseVertices(flipPose(flipPose(pose))), poseVertices(pose)))
  assert.ok(!samePoints(poseVertices(flipPose(pose)), poseVertices(pose)))
  assert.ok(Math.abs(areaOf(poseVertices(turnPose(pose, 30))) - shapeArea("tanParallelogram")) < 1e-9)
})

test("a piece snaps into a matching slot only when it is turned the right way", () => {
  const slots = slotsFor("house")
  const roof = slots.findIndex((slot) => slot.shape === "trapezoid")
  const slot = slots[roof]
  assert.ok(slot)
  const near: Pose = { ...slot, x: slot.x + 0.3, y: slot.y - 0.2 }
  const open = slots.map((_, index) => index)
  assert.equal(snapToSlot(near, slots, open, 1), roof)
  assert.equal(snapToSlot(turnPose(near, 60), slots, open, 1), null)
  assert.equal(snapToSlot(near, slots, open, 0.1), null)
  assert.equal(
    snapToSlot(
      near,
      slots,
      open.filter((index) => index !== roof),
      1
    ),
    null
  )
})

test("silhouettes accept other ways to fill them, such as triangles inside a hexagon", () => {
  const slots = slotsFor("sun")
  const hexagon = slots[0]
  assert.ok(hexagon)
  const placed: Array<Pose> = []
  for (let k = 0; k < 6; k++) {
    const turn = k % 2 === 0 ? 0 : 60
    const angle = ((k * 60 + 30) * Math.PI) / 180
    const guess: Pose = {
      shape: "triangle",
      x: hexagon.x + Math.cos(angle) * 0.58 + 0.08,
      y: hexagon.y - Math.sin(angle) * 0.58 - 0.05,
      turn,
      flip: false
    }
    const snapped = snapToRegion(guess, slots, placed, 0.6) ?? snapToRegion(turnPose(guess, 60), slots, placed, 0.6)
    assert.ok(snapped, `triangle ${k}`)
    placed.push(snapped)
  }
  assert.equal(placed.length, 6)
  assert.ok(!openSlots(slots, placed).includes(0))
  assert.equal(isCovered(slots, placed), false)
  const rest = slots.slice(1)
  assert.equal(isCovered(slots, [...placed, ...rest]), true)
})

test("a piece that would stick out of the window or overlap another never snaps", () => {
  const slots = slotsFor("tree")
  const outside: Pose = { shape: "hexagon", x: 9, y: 9, turn: 0, flip: false }
  assert.equal(snapToRegion(outside, slots, [], 0.6), null)
  const hexagon = slots[0]
  assert.ok(hexagon)
  assert.equal(snapToRegion({ ...hexagon, x: hexagon.x + 0.1 }, slots, [hexagon], 0.6), null)
  const placedRegion = slots.map(poseVertices)
  assert.ok(insideRegion(poseVertices(hexagon), placedRegion))
})

test("free mosaics snap to a neighbor's corner and stay on the board", () => {
  const board = { x: 0, y: 0, w: 6, h: 5 }
  const first: Pose = { shape: "square", x: 2, y: 2, turn: 0, flip: false }
  const free = snapFree(first, board, [], 0.4)
  assert.ok(free)
  const next = snapFree({ shape: "square", x: 3.1, y: 2.05, turn: 0, flip: false }, board, [first], 0.4)
  assert.ok(next)
  assert.ok(Math.abs(next.x - 3) < 1e-9 && Math.abs(next.y - 2) < 1e-9)
  assert.equal(snapFree({ shape: "square", x: 5.9, y: 2, turn: 0, flip: false }, board, [], 0.05), null)
})

const Glass = { shapes: ShapeGlass, tans: TanGlass }
const Exact = { tray: "exact", preturned: true, flips: false } as const

const slotBoard = (name: (typeof DesignNames)[number]): MosaicBoard => {
  const slots = slotsFor(name)
  return { mode: "slots", slots, window: designWindow(slots, 0.09) }
}

const playOf = (pieces: ReadonlyArray<MosaicPiece>): MosaicPlay => ({
  pieces,
  nextId: pieces.length,
  selected: null,
  misses: 0,
  hints: 0,
  hintSlot: null,
  popped: null,
  pops: 0,
  nudge: null
})

const dealt = (name: (typeof DesignNames)[number]): ReadonlyArray<MosaicPiece> =>
  dealPieces(slotsFor(name), Exact, Glass, seededRandom(3)).pieces

const placeAt = (piece: MosaicPiece, slot: Pose, index: number): MosaicPiece => ({
  ...withPose(piece, slot),
  spot: "placed",
  slot: index
})

const NoTray = { x: -100, y: -100, w: 1, h: 1 }

const dropRules = (bins: boolean): DropRules => ({
  bins,
  limit: 2,
  trayZone: NoTray,
  boardPad: 100,
  radius: 1,
  nudgeReach: 1.2,
  countMiss: true
})

test("dealing a puzzle puts one piece per slot in the tray, turned like its slot on the first level", () => {
  const slots = slotsFor("house")
  const deal = dealPieces(slots, Exact, Glass, seededRandom(5))
  assert.equal(deal.pieces.length, slots.length)
  assert.deepEqual([...deal.cells].sort(), slots.map((slot) => slot.shape).sort())
  assert.ok(deal.pieces.every((piece, home) => piece.spot === "tray" && piece.home === home && piece.id === home))
  assert.ok(deal.pieces.every((piece, home) => piece.shape === deal.cells[home]))
  assert.ok(deal.pieces.every((piece) => slots.some((slot) => slot.shape === piece.shape && slot.turn === piece.turn)))
})

test("unturned deals use the lattice's sixty degree steps and bins deal one of each free shape", () => {
  const turned = dealPieces(slotsFor("castle"), { ...Exact, preturned: false }, Glass, seededRandom(9))
  assert.ok(turned.pieces.every((piece) => piece.turn % 60 === 0))
  const bins = dealPieces(slotsFor("sun"), { ...Exact, tray: "bins" }, Glass, seededRandom(9))
  assert.deepEqual(bins.cells, FreeShapes)
  assert.deepEqual(
    bins.pieces.map((piece) => piece.glass),
    FreeShapes.map((shape) => ShapeGlass[shape])
  )
})

const seeded = (seed: number) => seededRandom(seed)

test("picking a design skips the ones just played until every one has been played", () => {
  const options: ReadonlyArray<string> = ["sun", "house", "tree"]
  for (let seed = 0; seed < 20; seed++) {
    assert.equal(pickDesign(options, ["sun", "house"], seeded(seed)), "tree")
    assert.ok(options.includes(pickDesign(options, options, seeded(seed)) ?? "boat"))
  }
})

test("a slot taken by a placed piece is no longer open, and filling every slot completes the puzzle", () => {
  const board = slotBoard("house")
  const pieces = dealt("house")
  assert.deepEqual(
    openSlotList(board, pieces, -1),
    board.slots.map((_, index) => index)
  )
  const taken = new Set<number>()
  const placed = pieces.map((piece) => {
    const index = board.slots.findIndex((slot, at) => !taken.has(at) && slot.shape === piece.shape)
    taken.add(index)
    return placeAt(piece, board.slots[index] ?? piece, index)
  })
  const first = placed[0]
  assert.ok(first && first.slot !== null)
  const partly = [first, ...pieces.slice(1)]
  assert.equal(isComplete(board, partly), false)
  assert.ok(!openSlotList(board, partly, -1).includes(first.slot))
  assert.ok(openSlotList(board, partly, first.id).includes(first.slot))
  assert.equal(isComplete(board, placed), true)
  assert.equal(isComplete({ ...board, mode: "region" }, placed), true)
})

test("landing near a matching slot snaps to its center, and a wrong turn nearby only nudges", () => {
  const board = slotBoard("house")
  const roof = board.slots.findIndex((slot) => slot.shape === "trapezoid")
  const slot = board.slots[roof]
  assert.ok(slot)
  const base = dealt("house")[0]
  assert.ok(base)
  const piece: MosaicPiece = {
    ...withPose(base, slot),
    id: 0,
    spot: "loose",
    slot: null
  }
  const right = land(board, [piece], piece, { ...slot, x: slot.x + 0.2, y: slot.y }, 1, 1.2)
  assert.equal(right.placed, true)
  assert.equal(right.piece.slot, roof)
  assert.equal(right.piece.x, slot.x)
  const wrong = land(board, [piece], piece, { ...slot, x: slot.x + 0.2, turn: slot.turn + 60 }, 1, 1.2)
  assert.equal(wrong.placed, false)
  assert.equal(wrong.nudge, true)
  assert.equal(wrong.piece.spot, "loose")
})

test("a hint picks an open slot with a matching piece and turns that piece to fit", () => {
  const board = slotBoard("house")
  const pieces = dealPieces(board.slots, { ...Exact, preturned: false }, Glass, seededRandom(2)).pieces
  const hint = hintFor(board, pieces)
  assert.ok(hint)
  const slot = board.slots[hint.slot]
  assert.ok(slot && hint.piece)
  assert.equal(hint.piece.shape, slot.shape)
  assert.equal(hint.piece.turn, slot.turn)
  const play = giveHint(board, playOf(pieces))
  assert.ok(play)
  assert.equal(play.hints, 1)
  assert.equal(play.hintSlot, hint.slot)
  assert.equal(play.selected, hint.piece.id)
  assert.equal(play.nudge, hint.piece.id)
})

test("turning a loose piece into its slot places it, and placed pieces never turn", () => {
  const board = slotBoard("house")
  const roof = board.slots.findIndex((slot) => slot.shape === "trapezoid")
  const slot = board.slots[roof]
  assert.ok(slot)
  const base = dealt("house").find((piece) => piece.shape === "trapezoid")
  assert.ok(base)
  const loose: MosaicPiece = { ...withPose(base, { ...slot, turn: slot.turn - 60 }), spot: "loose" }
  const turned = turnOnBoard(board, playOf([loose]), loose, slot, 1, 1.2)
  assert.ok(turned)
  assert.equal(turned.placed, true)
  assert.equal(turned.play.popped, loose.id)
  assert.equal(turned.play.pops, 1)
  const placed = turned.play.pieces[0]
  assert.ok(placed)
  assert.equal(turnOnBoard(board, turned.play, placed, slot, 1, 1.2), null)
  const tray = turnOnBoard(board, playOf([base]), base, { ...slot, turn: 90 }, 1, 1.2)
  assert.equal(tray?.play.pieces[0]?.turn, 90)
  assert.equal(tray?.play.selected, base.id)
})

test("dropping in the tray or off the board returns a piece, misses count, and bins refill and cap the board", () => {
  const board = slotBoard("house")
  const piece = dealt("house")[0]
  assert.ok(piece)
  const loose: MosaicPiece = { ...piece, spot: "loose", x: 0, y: 0 }
  const back = dropOnBoard(
    board,
    playOf([loose]),
    loose,
    { x: 0, y: 0 },
    { ...dropRules(false), trayZone: { x: -1, y: -1, w: 2, h: 2 } }
  )
  assert.equal(back._tag, "Tray")
  assert.equal(back._tag === "Tray" && back.play.pieces[0]?.spot, "tray")
  const missed = dropOnBoard(board, playOf([loose]), loose, { x: 50, y: 50 }, dropRules(false))
  assert.equal(missed._tag === "Board" && missed.play.misses, 1)
  const outside = dropOnBoard(board, playOf([loose]), loose, { x: 50, y: 50 }, { ...dropRules(false), boardPad: 0 })
  assert.equal(outside._tag === "Tray" && outside.play.pieces[0]?.spot, "tray")
  const free: MosaicBoard = { mode: "free", slots: [], window: { x: 0, y: 0, w: 9, h: 6.5 } }
  const square: MosaicPiece = { ...piece, shape: "square", turn: 0, flip: false, spot: "tray" }
  const placed = dropOnBoard(free, playOf([square]), square, { x: 3, y: 3 }, dropRules(true))
  assert.equal(placed._tag, "Board")
  assert.ok(placed._tag === "Board" && placed.placed)
  assert.equal(placed._tag === "Board" && placed.play.pieces.length, 2)
  assert.equal(placed._tag === "Board" && placed.play.nextId, 2)
  const full = playOf([{ ...square, id: 5, spot: "placed" }, { ...square, id: 6, spot: "loose" }, square])
  assert.equal(dropOnBoard(free, full, square, { x: 6, y: 3 }, dropRules(true))._tag, "Full")
})

test("recoloring a finished pane steps its glass and replays its pop", () => {
  const first = dealt("sun")[0]
  assert.ok(first)
  const piece: MosaicPiece = { ...first, spot: "placed" }
  const play = recolorPiece(playOf([piece]), piece)
  assert.equal(play.pieces[0]?.glass, piece.glass + 1)
  assert.equal(play.popped, piece.id)
  assert.equal(play.pops, 1)
  assert.deepEqual(placedPanes(play.pieces), [
    { shape: piece.shape, x: piece.x, y: piece.y, turn: piece.turn, flip: piece.flip, glass: piece.glass + 1 }
  ])
})
