import type { InstrumentId, Song, SongNote, SongPhrase } from "../engine/music-painting.ts"

export const SongIds = [
  "twinkle",
  "mary",
  "odeToJoy",
  "oldMacdonald",
  "jingleBells",
  "frereJacques",
  "rowYourBoat",
  "happyBirthday",
  "hotCrossBuns",
  "londonBridge"
] as const
export type SongId = (typeof SongIds)[number]

type Written = string | readonly [string, number]

const phrase = (instrument: InstrumentId, ...notes: ReadonlyArray<Written>): SongPhrase => ({
  instrument,
  notes: notes.map((note): SongNote =>
    typeof note === "string" ? { pitch: note, beats: 1 } : { pitch: note[0], beats: note[1] }
  )
})

export const Songs: Record<SongId, Song> = {
  twinkle: {
    phrases: [
      phrase("piano", "C4", "C4", "G4", "G4", "A4", "A4", ["G4", 2]),
      phrase("bells", "F4", "F4", "E4", "E4", "D4", "D4", ["C4", 2]),
      phrase("harp", "G4", "G4", "F4", "F4", "E4", "E4", ["D4", 2]),
      phrase("kalimba", "G4", "G4", "F4", "F4", "E4", "E4", ["D4", 2])
    ]
  },
  mary: {
    phrases: [
      phrase("marimba", "E4", "D4", "C4", "D4", "E4", "E4", ["E4", 2]),
      phrase("flute", "D4", "D4", ["D4", 2], "E4", "G4", ["G4", 2]),
      phrase("musicBox", "E4", "D4", "C4", "D4", "E4", "E4", "E4", "E4"),
      phrase("piano", "D4", "D4", "E4", "D4", ["C4", 4])
    ]
  },
  odeToJoy: {
    phrases: [
      phrase("flute", "E4", "E4", "F4", "G4", "G4", "F4", "E4", "D4"),
      phrase("harp", "C4", "C4", "D4", "E4", "E4", "D4", ["D4", 2]),
      phrase("piano", "E4", "E4", "F4", "G4", "G4", "F4", "E4", "D4"),
      phrase("bells", "C4", "C4", "D4", "E4", "D4", "C4", ["C4", 2])
    ]
  },
  oldMacdonald: {
    phrases: [
      phrase("marimba", "C4", "C4", "C4", "G3", "A3", "A3", ["G3", 2]),
      phrase("kalimba", "E4", "E4", "D4", "D4", ["C4", 4]),
      phrase("piano", "C4", "C4", "C4", "G3", "A3", "A3", ["G3", 2]),
      phrase("flute", "E4", "E4", "D4", "D4", ["C4", 4])
    ]
  },
  jingleBells: {
    phrases: [
      phrase("bells", "E4", "E4", ["E4", 2], "E4", "E4", ["E4", 2]),
      phrase("musicBox", "E4", "G4", "C4", "D4", ["E4", 4]),
      phrase("piano", "F4", "F4", "F4", "F4", "F4", "E4", "E4", "E4"),
      phrase("kalimba", "E4", "D4", "D4", "E4", ["D4", 2], ["G4", 2])
    ]
  },
  frereJacques: {
    phrases: [
      phrase("piano", "C4", "D4", "E4", "C4", "C4", "D4", "E4", "C4"),
      phrase("flute", "E4", "F4", ["G4", 2], "E4", "F4", ["G4", 2]),
      phrase("bells", "G4", "A4", "G4", "F4", "E4", "C4", "G4", "A4", "G4", "F4", "E4", "C4"),
      phrase("marimba", "C4", "G3", ["C4", 2], "C4", "G3", ["C4", 2])
    ]
  },
  rowYourBoat: {
    phrases: [
      phrase("harp", ["C4", 2], ["C4", 2], "C4", "D4", ["E4", 2]),
      phrase("flute", "E4", "D4", "E4", "F4", ["G4", 4]),
      phrase("musicBox", "C5", "C5", "C5", "G4", "G4", "G4", "E4", "E4", "E4", "C4", "C4", "C4"),
      phrase("piano", "G4", "F4", "E4", "D4", ["C4", 4])
    ]
  },
  happyBirthday: {
    phrases: [
      phrase("piano", "G3", "G3", "A3", "G3", "C4", ["B3", 3]),
      phrase("kalimba", "G3", "G3", "A3", "G3", "D4", ["C4", 3]),
      phrase("bells", "G3", "G3", "G4", "E4", "C4", "B3", ["A3", 2]),
      phrase("harp", "F4", "F4", "E4", "C4", "D4", ["C4", 3])
    ]
  },
  hotCrossBuns: {
    phrases: [
      phrase("marimba", "E4", "D4", ["C4", 2], "E4", "D4", ["C4", 2]),
      phrase("bells", "C4", "C4", "C4", "C4", "D4", "D4", "D4", "D4"),
      phrase("piano", "E4", "D4", ["C4", 2])
    ]
  },
  londonBridge: {
    phrases: [
      phrase("piano", "G4", "A4", "G4", "F4", "E4", "F4", ["G4", 2]),
      phrase("marimba", "D4", "E4", ["F4", 2], "E4", "F4", ["G4", 2]),
      phrase("flute", "G4", "A4", "G4", "F4", "E4", "F4", ["G4", 2]),
      phrase("bells", ["D4", 2], ["G4", 2], "E4", ["C4", 3])
    ]
  }
}
