import { clamp } from "./geometry.ts"
import type { Point } from "./geometry.ts"

export const InstrumentIds = ["piano", "marimba", "bells", "flute", "harp", "musicBox", "kalimba", "drum"] as const
export type InstrumentId = (typeof InstrumentIds)[number]

export const Tempos = ["slow", "fast"] as const
export type Tempo = (typeof Tempos)[number]

const ScaleIds = ["pentatonic", "major"] as const
export type ScaleId = (typeof ScaleIds)[number]

export interface Mark {
  readonly instrument: InstrumentId
  readonly points: ReadonlyArray<Point>
  readonly held?: boolean
}

export interface Note {
  readonly column: number
  readonly step: number
  readonly instrument: InstrumentId
  readonly x: number
  readonly y: number
}

export interface ScoreOptions {
  readonly columns: number
  readonly steps: number
  readonly maxPerColumn: number
}

export interface SongNote {
  readonly pitch: string
  readonly beats: number
}

export interface SongPhrase {
  readonly instrument: InstrumentId
  readonly notes: ReadonlyArray<SongNote>
}

export interface Song {
  readonly phrases: ReadonlyArray<SongPhrase>
}

export interface Lane {
  readonly semitones: number
  readonly name: string
  readonly degree: number
}

export interface PlacedNote {
  readonly column: number
  readonly beats: number
  readonly step: number
  readonly instrument: InstrumentId
  readonly index: number
}

const NoteNames = ["C", "D", "E", "F", "G", "A", "B"] as const
const NaturalSemitones = [0, 2, 4, 5, 7, 9, 11] as const

const ScalePitches: Record<ScaleId, ReadonlyArray<string>> = {
  pentatonic: ["C4", "D4", "E4", "G4", "A4", "C5", "D5", "E5", "G5", "A5"],
  major: ["G3", "A3", "B3", "C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5"]
}

export const Rest = "rest"

const NoteDegrees: ReadonlyMap<string, number> = new Map(NoteNames.map((name, index) => [name, index]))

const degreeOf = (letter: string): number => NoteDegrees.get(letter) ?? -1

export const pitchSemitones = (pitch: string): number | null => {
  const match = /^([A-G])(#|b)?(-?\d)$/.exec(pitch)
  if (match === null) {
    return null
  }
  const accidental = match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0
  return (NaturalSemitones[degreeOf(match[1] ?? "C")] ?? 0) + accidental + (Number(match[3]) - 4) * 12
}

export const scaleLanes = (scale: ScaleId): ReadonlyArray<Lane> =>
  ScalePitches[scale].map((pitch) => ({
    semitones: pitchSemitones(pitch) ?? 0,
    name: pitch.slice(0, 1),
    degree: degreeOf(pitch.slice(0, 1))
  }))

export const laneCount = (scale: ScaleId): number => ScalePitches[scale].length

export const laneSemitones = (scale: ScaleId, step: number): number => {
  const lanes = scaleLanes(scale)
  return lanes[clamp(step, 0, lanes.length - 1)]?.semitones ?? 0
}

export const laneOfPitch = (scale: ScaleId, pitch: string): number => {
  const semitones = pitchSemitones(pitch)
  return scaleLanes(scale).findIndex((lane) => lane.semitones === semitones)
}

export const frequencyFor = (semitones: number, root: number): number => root * 2 ** (semitones / 12)

export const stepForY = (y: number, steps: number): number =>
  clamp(Math.floor((1 - clamp(y, 0, 1)) * steps), 0, steps - 1)

export const columnForX = (x: number, columns: number): number =>
  clamp(Math.floor(clamp(x, 0, 1) * columns), 0, columns - 1)

export const laneCenter = (step: number, steps: number): number => 1 - (step + 0.5) / steps

const densify = (points: ReadonlyArray<Point>, gap: number): Array<Point> => {
  const result: Array<Point> = []
  points.forEach((point, index) => {
    const previous = points[index - 1]
    if (previous !== undefined) {
      const length = Math.hypot(point.x - previous.x, point.y - previous.y)
      const pieces = Math.ceil(length / gap)
      for (let piece = 1; piece < pieces; piece++) {
        const t = piece / pieces
        result.push({ x: previous.x + (point.x - previous.x) * t, y: previous.y + (point.y - previous.y) * t })
      }
    }
    result.push(point)
  })
  return result
}

export const scoreFromMarks = (marks: ReadonlyArray<Mark>, options: ScoreOptions): Array<Note> => {
  const { columns, steps, maxPerColumn } = options
  const seen = new Set<string>()
  const perColumn = new Map<number, number>()
  const notes: Array<Note> = []
  for (const mark of marks) {
    const sums = new Map<number, { y: number; count: number }>()
    for (const point of densify(mark.points, 1 / (columns * 4))) {
      const column = columnForX(point.x, columns)
      const sum = sums.get(column) ?? { y: 0, count: 0 }
      sums.set(column, { y: sum.y + point.y, count: sum.count + 1 })
    }
    const first = Math.min(...sums.keys())
    for (const [column, sum] of sums) {
      if (mark.held === true && column !== first) {
        continue
      }
      const y = sum.y / sum.count
      const step = stepForY(y, steps)
      const key = `${column}:${mark.instrument}:${step}`
      const used = perColumn.get(column) ?? 0
      if (seen.has(key) || used >= maxPerColumn) {
        continue
      }
      seen.add(key)
      perColumn.set(column, used + 1)
      notes.push({ column, step, instrument: mark.instrument, x: (column + 0.5) / columns, y })
    }
  }
  return [...notes].sort((a, b) => a.column - b.column || b.step - a.step)
}

export const notesInColumn = (score: ReadonlyArray<Note>, column: number): Array<Note> =>
  score.filter((note) => note.column === column)

export const sweepAt = (elapsed: number, loopLength: number): number =>
  loopLength <= 0 ? 0 : (((elapsed % loopLength) + loopLength) % loopLength) / loopLength

export const columnsCrossed = (from: number, to: number, columns: number): Array<number> => {
  const startOf = (fraction: number) => Math.floor(fraction * columns)
  if (to === from) {
    return []
  }
  const first = startOf(from) + 1
  const last = to > from ? startOf(to) : startOf(to) + columns
  const crossed: Array<number> = []
  for (let column = first; column <= last; column++) {
    crossed.push(column % columns)
  }
  return crossed
}

export const beatLength = (tempo: Tempo, slow: number, fast: number): number => (tempo === "slow" ? slow : fast)

export const loopLength = (columns: number, beat: number): number => columns * beat

export const songBeats = (song: Song): number =>
  song.phrases.reduce((total, phrase) => total + phrase.notes.reduce((sum, note) => sum + note.beats, 0), 0)

export const songColumns = (song: Song, least: number): number => Math.max(least, Math.ceil(songBeats(song) / 4) * 4)

export const placeSong = (song: Song, scale: ScaleId): Array<PlacedNote> => {
  const placed: Array<PlacedNote> = []
  let column = 0
  for (const phrase of song.phrases) {
    for (const note of phrase.notes) {
      const step = note.pitch === Rest ? -1 : laneOfPitch(scale, note.pitch)
      if (step >= 0) {
        placed.push({ column, beats: note.beats, step, instrument: phrase.instrument, index: placed.length })
      }
      column += note.beats
    }
  }
  return placed
}

const wobble = (seed: number): number => {
  const value = Math.sin(seed * 12.9898 + 78.233) * 43_758.5453
  return value - Math.floor(value) - 0.5
}

const dab = (note: PlacedNote, columns: number, steps: number): Array<Point> => {
  const cell = 1 / columns
  const lane = 1 / steps
  const x = (note.column + 0.5) * cell + wobble(note.index) * cell * 0.1
  const y = laneCenter(note.step, steps) + wobble(note.index + 31) * lane * 0.08
  const hook = wobble(note.index + 7) * 0.24
  return [
    { x: x - cell * 0.14, y: y + lane * 0.08 },
    { x: x - cell * 0.02, y: y + lane * 0.02 },
    { x: x + cell * 0.1, y: y - lane * 0.05 },
    { x: x + cell * (0.18 + hook * 0.2), y: y - lane * (0.06 - hook * 0.5) }
  ]
}

const stroke = (note: PlacedNote, columns: number, steps: number): Array<Point> => {
  const cell = 1 / columns
  const lane = 1 / steps
  const start = (note.column + 0.35) * cell
  const end = (note.column + note.beats - 0.35) * cell
  const center = laneCenter(note.step, steps)
  const pieces = Math.max(4, note.beats * 3)
  const phase = wobble(note.index) * Math.PI
  return Array.from({ length: pieces + 1 }, (_, piece) => {
    const t = piece / pieces
    return { x: start + (end - start) * t, y: center + Math.sin(phase + t * Math.PI * note.beats) * lane * 0.16 }
  })
}

export const songMarks = (song: Song, scale: ScaleId, columns: number): Array<Mark> => {
  const steps = laneCount(scale)
  return placeSong(song, scale).map((note) =>
    note.beats >= 2
      ? { instrument: note.instrument, points: stroke(note, columns, steps), held: true }
      : { instrument: note.instrument, points: dab(note, columns, steps) }
  )
}
