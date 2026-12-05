import { shuffle } from "./random.ts"
import { clamp } from "./geometry.ts"
export const pickChoices = <Id extends string>(
  answer: Id,
  pool: ReadonlyArray<Id>,
  random: () => number,
  count: number
): ReadonlyArray<Id> => {
  const others = shuffle(
    [...new Set(pool)].filter((id) => id !== answer),
    random
  ).slice(0, Math.max(0, count - 1))
  return shuffle([answer, ...others], random)
}

export const pickMystery = <Id extends string>(
  pool: ReadonlyArray<Id>,
  recent: ReadonlyArray<Id>,
  random: () => number
): Id | null => {
  const fresh = pool.filter((id) => !recent.includes(id))
  const from = fresh.length > 0 ? fresh : pool.filter((id) => id !== recent.at(-1))
  const list = from.length > 0 ? from : pool
  return list[Math.floor(random() * list.length)] ?? null
}

export const revealsBeforeGuess = (
  tappable: number,
  options: { readonly minReveals: number; readonly share: number }
): number => clamp(Math.ceil(tappable * options.share), options.minReveals, tappable)
