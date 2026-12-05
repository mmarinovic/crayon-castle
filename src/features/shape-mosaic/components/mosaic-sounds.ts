import type { SynthSound } from "../../../services/toy-synth.ts"

export const MosaicSoundNames = ["click", "turn", "lift", "shimmer", "tap"] as const
export type MosaicSoundName = (typeof MosaicSoundNames)[number]

export const MosaicSounds: Readonly<Record<MosaicSoundName, SynthSound>> = {
  click: {
    tones: [
      { frequency: 1760, delay: 0, length: 0.05, type: "square", volume: 0.05 },
      { frequency: 2637, delay: 0.035, length: 0.35, type: "triangle", volume: 0.09 },
      { frequency: 3520, delay: 0.06, length: 0.28, type: "sine", volume: 0.05 }
    ],
    hiss: [{ delay: 0, length: 0.04, from: 6000, to: 3000, volume: 0.18 }]
  },
  turn: {
    tones: [{ frequency: 520, delay: 0, length: 0.12, type: "triangle", volume: 0.09, glideTo: 780 }],
    hiss: []
  },
  lift: {
    tones: [{ frequency: 660, delay: 0, length: 0.09, type: "sine", volume: 0.08, glideTo: 880 }],
    hiss: []
  },
  shimmer: {
    tones: [
      { frequency: 1318.5, delay: 0, length: 0.9, type: "triangle", volume: 0.07 },
      { frequency: 1568, delay: 0.1, length: 0.9, type: "triangle", volume: 0.06 },
      { frequency: 2093, delay: 0.2, length: 1, type: "sine", volume: 0.05 },
      { frequency: 2637, delay: 0.3, length: 1.1, type: "sine", volume: 0.04 }
    ],
    hiss: []
  },
  tap: {
    tones: [{ frequency: 1046.5, delay: 0, length: 0.14, type: "triangle", volume: 0.08 }],
    hiss: []
  }
}
