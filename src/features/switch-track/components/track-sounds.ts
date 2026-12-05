import type { SynthSound } from "../../../services/toy-synth.ts"

export const TrackSoundNames = ["clack", "whistle", "boing", "chime", "chug"] as const
export type TrackSoundName = (typeof TrackSoundNames)[number]

export const TrackSounds: Readonly<Record<TrackSoundName, SynthSound>> = {
  clack: {
    tones: [
      { frequency: 190, delay: 0, length: 0.06, type: "square", volume: 0.06 },
      { frequency: 140, delay: 0.07, length: 0.07, type: "square", volume: 0.06 }
    ],
    hiss: [{ delay: 0, length: 0.08, from: 2400, to: 1400, volume: 0.12 }]
  },
  whistle: {
    tones: [
      { frequency: 740, delay: 0.05, length: 0.42, type: "triangle", volume: 0.07, glideTo: 760 },
      { frequency: 932, delay: 0.05, length: 0.42, type: "triangle", volume: 0.06, glideTo: 955 }
    ],
    hiss: [{ delay: 0.45, length: 0.55, from: 3200, to: 700, volume: 0.22 }]
  },
  boing: {
    tones: [
      { frequency: 320, delay: 0, length: 0.3, type: "sine", volume: 0.18, glideTo: 120 },
      { frequency: 180, delay: 0.28, length: 0.22, type: "sine", volume: 0.14, glideTo: 420 }
    ],
    hiss: []
  },
  chime: {
    tones: [
      { frequency: 1318.5, delay: 0, length: 0.9, type: "triangle", volume: 0.1 },
      { frequency: 1975.5, delay: 0.01, length: 0.6, type: "sine", volume: 0.06 },
      { frequency: 659.25, delay: 0, length: 1.1, type: "sine", volume: 0.08 },
      { frequency: 220, delay: 0.55, length: 0.07, type: "square", volume: 0.05 }
    ],
    hiss: [{ delay: 0.55, length: 0.08, from: 2200, to: 1200, volume: 0.1 }]
  },
  chug: {
    tones: [],
    hiss: [
      { delay: 0, length: 0.14, from: 1800, to: 900, volume: 0.12 },
      { delay: 0.2, length: 0.14, from: 1800, to: 900, volume: 0.1 },
      { delay: 0.4, length: 0.14, from: 1800, to: 900, volume: 0.08 }
    ]
  }
}
