import { DrawPrompts } from "../constants/draw-it.ts"
import type { DrawPrompt } from "../constants/draw-it.ts"
import { seededRandom, shuffle } from "./random.ts"

export const promptsAt = (level: number): ReadonlyArray<DrawPrompt> => {
  const reached = DrawPrompts.reduce((best, prompt) => (prompt.level <= level ? Math.max(best, prompt.level) : best), 1)
  return DrawPrompts.filter((prompt) => prompt.level === reached)
}

export const drawPromptFor = (level: number, seed: number, previous: string | null = null): DrawPrompt => {
  const pool = promptsAt(level)
  const options = pool.length > 1 && previous !== null ? pool.filter((prompt) => prompt.id !== previous) : pool
  return shuffle(options, seededRandom(seed))[0] ?? DrawPrompts[0] ?? { id: "sun", level: 1, art: [] }
}

export const drawPromptById = (id: string): DrawPrompt | undefined => DrawPrompts.find((prompt) => prompt.id === id)
