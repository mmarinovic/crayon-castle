import { LanternBellHz } from "../../../constants/lantern-ripple.ts"
import type { SynthSound, SynthTone } from "../../../services/toy-synth.ts"

export const LanternSoundNames = ["bell", "chord", "rewind", "turn", "miss", "sparkle", "pick"] as const
export type LanternSoundName = (typeof LanternSoundNames)[number]

const bell = (color: number, delay: number, volume: number): ReadonlyArray<SynthTone> => {
  const frequency = LanternBellHz[color] ?? LanternBellHz[0]
  return [
    { frequency, delay, length: 1.5, type: "sine", volume },
    { frequency: frequency * 2, delay, length: 0.7, type: "sine", volume: volume * 0.35 },
    { frequency: frequency * 3.01, delay, length: 0.25, type: "triangle", volume: volume * 0.15 }
  ]
}

export const lanternSound = (name: LanternSoundName, colors: ReadonlyArray<number>): SynthSound => {
  switch (name) {
    case "bell":
      return { tones: colors.flatMap((color) => bell(color, 0, 0.14)), hiss: [] }
    case "chord":
      return { tones: colors.flatMap((color, index) => bell(color, index * 0.06, 0.08)), hiss: [] }
    case "rewind":
      return {
        tones: [
          { frequency: 1400, delay: 0, length: 0.9, type: "triangle", volume: 0.06, glideTo: 380 },
          { frequency: 700, delay: 0.1, length: 0.9, type: "sine", volume: 0.06, glideTo: 220 }
        ],
        hiss: [{ delay: 0, length: 1.2, from: 400, to: 2600, volume: 0.1 }]
      }
    case "turn":
      return {
        tones: [
          { frequency: 196, delay: 0, length: 1.3, type: "sine", volume: 0.1, glideTo: 294 },
          { frequency: 392, delay: 0.2, length: 1.1, type: "triangle", volume: 0.04, glideTo: 587 }
        ],
        hiss: [{ delay: 0, length: 1.3, from: 600, to: 1800, volume: 0.06 }]
      }
    case "miss":
      return {
        tones: [
          { frequency: 330, delay: 0, length: 0.25, type: "sine", volume: 0.12, glideTo: 262 },
          { frequency: 262, delay: 0.16, length: 0.3, type: "sine", volume: 0.1, glideTo: 220 }
        ],
        hiss: []
      }
    case "sparkle":
      return {
        tones: [1568, 1760, 2093, 2637, 3136].map((frequency, index) => ({
          frequency,
          delay: index * 0.07,
          length: 0.5,
          type: "sine" as const,
          volume: 0.06
        })),
        hiss: []
      }
    case "pick":
      return {
        tones: [{ frequency: 520, delay: 0, length: 0.14, type: "sine", volume: 0.1, glideTo: 880 }],
        hiss: []
      }
  }
}
