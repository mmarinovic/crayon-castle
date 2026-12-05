import assert from "node:assert/strict"
import { test } from "bun:test"
import { SongIds, Songs } from "../src/constants/music-painting-songs.ts"
import {
  beatLength,
  columnForX,
  columnsCrossed,
  frequencyFor,
  laneCenter,
  laneCount,
  laneOfPitch,
  laneSemitones,
  loopLength,
  notesInColumn,
  pitchSemitones,
  placeSong,
  Rest,
  scaleLanes,
  scoreFromMarks,
  songBeats,
  songColumns,
  songMarks,
  stepForY,
  sweepAt
} from "../src/engine/music-painting.ts"

const options = { columns: 16, steps: 10, maxPerColumn: 4 }

test("free painting uses a major pentatonic that climbs by octaves", () => {
  const root = 261.63
  const semitones = [0, 1, 2, 3, 4, 5].map((step) => laneSemitones("pentatonic", step))
  assert.deepEqual(semitones, [0, 2, 4, 7, 9, 12])
  assert.equal(laneCount("pentatonic"), 10)
  assert.ok(Math.abs(frequencyFor(24, root) - root * 4) < 1e-6)
  assert.ok(Math.abs(frequencyFor(9, 261.63) - 440) < 0.01)
})

test("songs use C major from the G below middle C up to the high E", () => {
  const lanes = scaleLanes("major")
  assert.deepEqual(lanes.map((lane) => lane.name).join(""), "GABCDEFGABCDE")
  assert.equal(lanes[0]?.semitones, -5)
  assert.equal(lanes.at(-1)?.semitones, 16)
  assert.deepEqual(
    lanes.map((lane) => lane.semitones),
    [-5, -3, -1, 0, 2, 4, 5, 7, 9, 11, 12, 14, 16]
  )
})

test("pitch names turn into semitones and lanes", () => {
  assert.equal(pitchSemitones("C4"), 0)
  assert.equal(pitchSemitones("A4"), 9)
  assert.equal(pitchSemitones("G3"), -5)
  assert.equal(pitchSemitones("F#4"), 6)
  assert.equal(pitchSemitones("Bb3"), -2)
  assert.equal(pitchSemitones("H4"), null)
  assert.equal(laneOfPitch("major", "C4"), 3)
  assert.equal(laneOfPitch("major", "F#4"), -1)
  assert.equal(laneOfPitch("pentatonic", "F4"), -1)
})

test("higher on the paper is a higher note", () => {
  assert.equal(stepForY(0, 10), 9)
  assert.equal(stepForY(0.999, 10), 0)
  assert.equal(stepForY(1.5, 10), 0)
  assert.equal(stepForY(-1, 10), 9)
  assert.equal(stepForY(laneCenter(4, 10), 10), 4)
  assert.equal(columnForX(0, 16), 0)
  assert.equal(columnForX(1, 16), 15)
})

test("a flat line plays one note in every column it crosses", () => {
  const score = scoreFromMarks(
    [
      {
        instrument: "piano",
        points: [
          { x: 0.01, y: 0.05 },
          { x: 0.99, y: 0.05 }
        ]
      }
    ],
    options
  )
  assert.equal(score.length, 16)
  assert.deepEqual(
    score.map((note) => note.column),
    Array.from({ length: 16 }, (_, index) => index)
  )
  assert.ok(score.every((note) => note.step === 9 && note.instrument === "piano"))
})

test("a tap plays a single note and the color picks the instrument", () => {
  const score = scoreFromMarks([{ instrument: "drum", points: [{ x: 0.5, y: 0.95 }] }], options)
  assert.deepEqual(
    score.map(({ column, step, instrument }) => ({ column, step, instrument })),
    [{ column: 8, step: 0, instrument: "drum" }]
  )
})

const tap = (y: number, instrument: "bells" | "harp") => ({ instrument, points: [{ x: 0.1, y }] })

test("the same note is not doubled and busy columns are capped", () => {
  const score = scoreFromMarks(
    [tap(0.5, "bells"), tap(0.5, "bells"), tap(0.5, "harp"), tap(0.1, "bells"), tap(0.3, "bells"), tap(0.9, "harp")],
    options
  )
  assert.equal(score.length, 4)
  assert.equal(notesInColumn(score, 1).length, 4)
  assert.equal(notesInColumn(score, 2).length, 0)
})

test("a diagonal line climbs note by note", () => {
  const score = scoreFromMarks(
    [
      {
        instrument: "flute",
        points: [
          { x: 0, y: 1 },
          { x: 1, y: 0 }
        ]
      }
    ],
    options
  )
  const steps = score.map((note) => note.step)
  assert.deepEqual(
    steps,
    [...steps].sort((a, b) => a - b)
  )
  assert.equal(steps[0], 0)
  assert.equal(steps.at(-1), 9)
})

test("the sweep loops and reports each column once", () => {
  assert.equal(sweepAt(0, 4000), 0)
  assert.equal(sweepAt(2000, 4000), 0.5)
  assert.equal(sweepAt(6000, 4000), 0.5)
  assert.deepEqual(columnsCrossed(0, 0.2, 16), [1, 2, 3])
  assert.deepEqual(columnsCrossed(0.2, 0.21, 16), [])
  assert.deepEqual(columnsCrossed(0.95, 0.05, 16), [0])
  assert.deepEqual(columnsCrossed(0.3, 0.3, 16), [])
})

test("a beat takes the same time however long the canvas is", () => {
  assert.equal(beatLength("slow", 380, 250), 380)
  assert.equal(beatLength("fast", 380, 250), 250)
  assert.equal(loopLength(16, 380), 6080)
  assert.equal(loopLength(32, 380) / 32, loopLength(16, 380) / 16)
})

const expected = (id: (typeof SongIds)[number]) =>
  Songs[id].phrases.flatMap((phrase) => phrase.notes).filter((note) => note.pitch !== Rest)

const playBack = (id: (typeof SongIds)[number]) => {
  const song = Songs[id]
  const columns = songColumns(song, 16)
  const score = scoreFromMarks(songMarks(song, "major", columns), {
    columns,
    steps: laneCount("major"),
    maxPerColumn: 5
  })
  const heard: Array<{ column: number; semitones: number }> = []
  for (let column = 0; column < columns; column++) {
    for (const note of notesInColumn(score, column)) {
      heard.push({ column, semitones: laneSemitones("major", note.step) })
    }
  }
  return heard
}

test("every song is a melody that fits the song lanes and the canvas", () => {
  for (const id of SongIds) {
    const song = Songs[id]
    const notes = expected(id)
    assert.ok(notes.length >= 10, id)
    assert.ok(
      notes.every((note) => laneOfPitch("major", note.pitch) >= 0 && Number.isInteger(note.beats)),
      id
    )
    const columns = songColumns(song, 16)
    assert.ok(columns >= songBeats(song) && columns % 4 === 0 && columns <= 36, id)
    assert.ok(new Set(song.phrases.map((phrase) => phrase.instrument)).size >= 3, id)
  }
})

test("each song played back gives exactly its melody, in time", () => {
  for (const id of SongIds) {
    const notes = expected(id)
    const heard = playBack(id)
    assert.deepEqual(
      heard.map((note) => note.semitones),
      notes.map((note) => pitchSemitones(note.pitch)),
      id
    )
    assert.deepEqual(
      heard.map((note) => note.column),
      placeSong(Songs[id], "major").map((note) => note.column),
      id
    )
  }
})

test("twinkle twinkle sounds like twinkle twinkle", () => {
  const names = ["C", "D", "E", "F", "G", "A", "B"]
  const letters = playBack("twinkle").map(({ semitones }) => names[[0, 2, 4, 5, 7, 9, 11].indexOf(semitones)])
  assert.equal(letters.join(""), "CCGGAAGFFEEDDCGGFFEEDGGFFEED")
  const odeColumns = playBack("odeToJoy").map((note) => note.column)
  assert.deepEqual(odeColumns.slice(0, 8), [0, 1, 2, 3, 4, 5, 6, 7])
})

test("a long note is one held stroke that plays once", () => {
  const marks = songMarks(Songs.twinkle, "major", 32)
  const held = marks.filter((mark) => mark.held === true)
  assert.equal(held.length, 4)
  const score = scoreFromMarks(held, { columns: 32, steps: laneCount("major"), maxPerColumn: 5 })
  assert.deepEqual(
    score.map((note) => note.column),
    [6, 14, 22, 30]
  )
  const xs = held[0]?.points.map((point) => point.x) ?? []
  assert.ok(Math.max(...xs) - Math.min(...xs) > 1 / 32)
})

test("short notes are little dabs inside their own beat", () => {
  const marks = songMarks(Songs.mary, "major", 32).filter((mark) => mark.held !== true)
  for (const mark of marks) {
    const columns = new Set(mark.points.map((point) => columnForX(point.x, 32)))
    assert.equal(columns.size, 1)
    assert.ok(mark.points.length >= 3)
  }
})
