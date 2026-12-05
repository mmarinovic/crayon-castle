export type Random = () => number

export const SeedSpan = 4_294_967_296

export const seededRandom = (seed: number): Random => {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / SeedSpan
  }
}

export const nextSeed = (seed: number): number => Math.floor(seededRandom(seed)() * SeedSpan)

export const randomInt = (random: Random, min: number, max: number): number =>
  min + Math.floor(random() * (max - min + 1))

export const shuffle = <A>(items: ReadonlyArray<A>, random: Random): Array<A> => {
  const out = [...items]
  for (let index = out.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    const here = out[index]
    const there = out[other]
    if (here !== undefined && there !== undefined) {
      out[index] = there
      out[other] = here
    }
  }
  return out
}
