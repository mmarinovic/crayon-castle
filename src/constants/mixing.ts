import type { Drops } from "../engine/mix.ts"

export type MixChallengeId =
  "orange" | "green" | "purple" | "pink" | "sky" | "gray" | "brown" | "lime" | "peach" | "lilac" | "navy" | "forest"

export interface MixChallenge {
  readonly id: MixChallengeId
  readonly recipe: Partial<Drops>
}

export const MixChallenges: ReadonlyArray<MixChallenge> = [
  { id: "orange", recipe: { red: 1, yellow: 1 } },
  { id: "green", recipe: { yellow: 1, blue: 1 } },
  { id: "purple", recipe: { red: 1, blue: 1 } },
  { id: "pink", recipe: { red: 1, white: 2 } },
  { id: "sky", recipe: { blue: 1, white: 2 } },
  { id: "gray", recipe: { white: 1, black: 1 } },
  { id: "brown", recipe: { red: 1, yellow: 1, blue: 1 } },
  { id: "lime", recipe: { yellow: 2, blue: 1 } },
  { id: "peach", recipe: { red: 1, yellow: 1, white: 2 } },
  { id: "lilac", recipe: { red: 1, blue: 1, white: 2 } },
  { id: "navy", recipe: { blue: 2, black: 1 } },
  { id: "forest", recipe: { yellow: 1, blue: 1, black: 1 } }
]
