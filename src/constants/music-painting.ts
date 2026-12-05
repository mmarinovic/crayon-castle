import type { InstrumentId } from "../engine/music-painting.ts"
import type { HexColor } from "../domain/coloring.ts"

export interface Instrument {
  readonly id: InstrumentId
  readonly color: HexColor
  readonly glyph: string
  readonly light: boolean
}

export const Instruments: ReadonlyArray<Instrument> = [
  {
    id: "piano",
    color: "#E53935",
    glyph: "M3 6h18v12H3z M7.5 12v6 M12 12v6 M16.5 12v6 M6 6v6h3V6 M10.5 6v6h3V6 M15 6v6h3V6",
    light: true
  },
  { id: "marimba", color: "#FB8C00", glyph: "M4 5v14 M8 6.5v11 M12 8v8 M16 9.5v5 M20 11v2 M3 9h18", light: false },
  {
    id: "bells",
    color: "#FDD835",
    glyph: "M12 3v2 M6 16c1-2 1-4 1-6a5 5 0 0 1 10 0c0 2 0 4 1 6z M5 16h14 M10.5 19a1.5 1.5 0 0 0 3 0",
    light: false
  },
  { id: "flute", color: "#43A047", glyph: "M3 16L18 6l3 2.5-15 10z M9 13h.01 M12 11h.01 M15 9h.01", light: true },
  { id: "harp", color: "#4FC3F7", glyph: "M6 21V3c6 0 10 4 12 10l-1 8z M9 7v14 M12 8v13 M15 11v10", light: false },
  {
    id: "musicBox",
    color: "#8E24AA",
    glyph: "M4 11h16v9H4z M4 11l3-4h10l3 4 M12 14.5v2.5 M9 3.5l3 2 3-2",
    light: true
  },
  { id: "kalimba", color: "#F06292", glyph: "M6 4h12l1.5 16h-15z M9 4v8 M12 4v10 M15 4v8 M10 16h4", light: false },
  {
    id: "drum",
    color: "#8D6E63",
    glyph:
      "M4 9c0-1.7 3.6-3 8-3s8 1.3 8 3v7c0 1.7-3.6 3-8 3s-8-1.3-8-3z M4 9c0 1.7 3.6 3 8 3s8-1.3 8-3 M7 3l3.5 4 M17 3l-3.5 4",
    light: true
  }
]

export const instrumentColor = (id: InstrumentId): string =>
  Instruments.find((instrument) => instrument.id === id)?.color ?? "#E53935"

export const LaneTints: ReadonlyArray<string> = [
  "#fff1f3",
  "#fff5ea",
  "#fffbe6",
  "#f1fbec",
  "#ebf8fb",
  "#eef2ff",
  "#f6efff",
  "#fff0f8",
  "#fff7ef",
  "#f2faf6"
]

export const MusicPaper = "#ffffff"

export const BeatLine = "rgba(42, 35, 80, 0.07)"

export const BarLine = "rgba(42, 35, 80, 0.14)"

export const PaintGloss = "rgba(255, 255, 255, 0.45)"

export const NoteGlow = "rgba(255, 255, 255, 0.9)"

export const SweepColor = "rgba(255, 200, 61, 0.95)"

export const DegreeTints: ReadonlyArray<string> = [
  "#ffe3e6",
  "#ffecd9",
  "#fff6c9",
  "#e3f6d9",
  "#dcf1fb",
  "#e6e6ff",
  "#f3e3ff"
]

export const LaneLabel = "rgba(42, 35, 80, 0.38)"

export const TonicLine = "rgba(42, 35, 80, 0.12)"

export const PreviewPaper = "#fffdf7"
