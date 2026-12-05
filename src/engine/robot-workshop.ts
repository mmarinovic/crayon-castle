import { AppConfig } from "../config.ts"
import type { BasicColor } from "../constants/basic-colors.ts"
import type { KidShape } from "../constants/kid-shapes.ts"
import { RobotPartColors, RobotPlainColors, RobotSlotIds, RobotSlotShapes } from "../constants/robot-workshop.ts"
import type { RobotSlot } from "../constants/robot-workshop.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.robotWorkshop

export interface RobotLevel {
  readonly slots: number
  readonly choices: number
  readonly colors: boolean
}

export interface RobotPart {
  readonly shape: KidShape
  readonly color: BasicColor
}

export interface RobotPlan {
  readonly slots: ReadonlyArray<RobotSlot>
  readonly parts: Readonly<Record<RobotSlot, RobotPart>>
  readonly colors: boolean
  readonly choices: number
}

export const robotLevel = (level: number): RobotLevel => levelAt(Config.levels, level)

const pick = <A>(items: ReadonlyArray<A>, random: () => number, fallback: A): A =>
  items[randomInt(random, 0, items.length - 1)] ?? fallback

export const makeRobotPlan = (level: number, seed: number): RobotPlan => {
  const spec = robotLevel(level)
  const random = seededRandom(seed)
  const part = (slot: RobotSlot): RobotPart => ({
    shape: pick(RobotSlotShapes[slot], random, "circle"),
    color: spec.colors ? pick(RobotPartColors, random, "blue") : RobotPlainColors[slot]
  })
  const parts = {
    body: part("body"),
    head: part("head"),
    feet: part("feet"),
    topper: part("topper")
  }
  return { slots: RobotSlotIds.slice(0, spec.slots), parts, colors: spec.colors, choices: spec.choices }
}

const samePart = (a: RobotPart, b: RobotPart): boolean => a.shape === b.shape && a.color === b.color

export const partChoices = (plan: RobotPlan, slot: RobotSlot, seed: number): ReadonlyArray<RobotPart> => {
  const random = seededRandom(seed * 13 + RobotSlotIds.indexOf(slot) + 1)
  const target = plan.parts[slot]
  const shapes = RobotSlotShapes[slot]
  const pool: Array<RobotPart> = plan.colors
    ? [
        ...shapes.filter((shape) => shape !== target.shape).map((shape) => ({ shape, color: target.color })),
        ...shuffle(
          RobotPartColors.filter((color) => color !== target.color),
          random
        )
          .slice(0, 2)
          .map((color) => ({ shape: target.shape, color })),
        ...shapes.flatMap((shape) =>
          RobotPartColors.filter((color) => color !== target.color).map((color) => ({ shape, color }))
        )
      ]
    : shapes.filter((shape) => shape !== target.shape).map((shape) => ({ shape, color: target.color }))
  const picked: Array<RobotPart> = [target]
  const ordered = plan.colors
    ? [...shuffle(pool.slice(0, shapes.length + 1), random), ...shuffle(pool.slice(shapes.length + 1), random)]
    : shuffle(pool, random)
  for (const candidate of ordered) {
    if (picked.length >= plan.choices) {
      break
    }
    if (!picked.some((known) => samePart(known, candidate))) {
      picked.push(candidate)
    }
  }
  return shuffle(picked, random)
}

export const partFits = (plan: RobotPlan, slot: RobotSlot, part: RobotPart): boolean => samePart(plan.parts[slot], part)

export const slotAt = (plan: RobotPlan, placed: number): RobotSlot | null => plan.slots[placed] ?? null

export const isRobotDone = (plan: RobotPlan, placed: number): boolean => placed >= plan.slots.length
