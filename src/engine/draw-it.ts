import { DrawPrompts } from "../constants/draw-it.ts"
import type { DrawPrompt } from "../constants/draw-it.ts"
import { AppConfig } from "../config.ts"
import { notRecent } from "./fresh-pick.ts"
import { seededRandom, shuffle } from "./random.ts"

export const promptsAt = (level: number): ReadonlyArray<DrawPrompt> => {
  const reached = DrawPrompts.reduce((best, prompt) => (prompt.level <= level ? Math.max(best, prompt.level) : best), 1)
  return DrawPrompts.filter((prompt) => prompt.level === reached)
}

export const drawPromptFor = (level: number, seed: number, recent: ReadonlyArray<string> = []): DrawPrompt => {
  const pool = promptsAt(level)
  const fresh = notRecent(
    pool.map((prompt) => prompt.id),
    recent.filter((id) => pool.some((prompt) => prompt.id === id)),
    AppConfig.drawIt.avoidRecent
  )
  const options = pool.filter((prompt) => fresh.includes(prompt.id))
  return shuffle(options, seededRandom(seed))[0] ?? DrawPrompts[0] ?? { id: "sun", level: 1, art: [] }
}

export const drawPromptById = (id: string): DrawPrompt | undefined => DrawPrompts.find((prompt) => prompt.id === id)
