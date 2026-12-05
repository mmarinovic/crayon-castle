import { AppConfig } from "../config.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.snowmanStack

export interface SnowLevel {
  readonly balls: number
  readonly step: number
}

export interface SnowBall {
  readonly id: number
  readonly size: number
}

export interface SnowRound {
  readonly balls: ReadonlyArray<SnowBall>
}

export const snowLevel = (level: number): SnowLevel => levelAt(Config.levels, level)

export const makeSnowRound = (level: number, seed: number): SnowRound => {
  const spec = snowLevel(level)
  const random = seededRandom(seed)
  const sizes: Array<number> = [Config.biggest]
  while (sizes.length < spec.balls) {
    const last = sizes.at(-1) ?? Config.biggest
    const wobble = randomInt(random, 0, 4) / 100
    sizes.push(Number((last * (1 - spec.step - wobble)).toFixed(3)))
  }
  const balls = sizes.map((size, id) => ({ id, size }))
  return { balls: shuffle(balls, random) }
}

export const biggestLeft = (round: SnowRound, stacked: ReadonlyArray<number>): SnowBall | null =>
  round.balls
    .filter((ball) => !stacked.includes(ball.id))
    .reduce<SnowBall | null>((best, ball) => (best === null || ball.size > best.size ? ball : best), null)

export const ballFits = (round: SnowRound, stacked: ReadonlyArray<number>, id: number): boolean =>
  biggestLeft(round, stacked)?.id === id

export const isStacked = (round: SnowRound, stacked: ReadonlyArray<number>): boolean =>
  stacked.length >= round.balls.length

export const stackedBalls = (round: SnowRound, stacked: ReadonlyArray<number>): ReadonlyArray<SnowBall> =>
  stacked.flatMap((id) => round.balls.filter((ball) => ball.id === id))
