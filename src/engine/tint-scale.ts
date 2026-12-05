import { Array as Arr } from "effect"
import { PaintCorners } from "../constants/palette.ts"
import { mixPaint } from "./mix.ts"
import type { Drops } from "./mix.ts"
import { randomInt, shuffle } from "./random.ts"
import type { Random } from "./random.ts"
import { clamp } from "./geometry.ts"

export type Ingredient = "red" | "yellow" | "blue" | "milk"

const Ingredients: ReadonlyArray<Ingredient> = ["red", "yellow", "blue", "milk"]

const PaintIngredients: Arr.NonEmptyReadonlyArray<Ingredient> = ["red", "yellow", "blue"]

export type Recipe = Readonly<Record<Ingredient, number>>

export const EmptyRecipe: Recipe = { red: 0, yellow: 0, blue: 0, milk: 0 }

export interface TintPuzzle {
  readonly target: Recipe
  readonly preset: Recipe
  readonly capacity: number
  readonly droppers: ReadonlyArray<Ingredient>
  readonly showRecipe: boolean
}

export type TintStatus = "empty" | "working" | "same" | "solved" | "spoiled"

export type TintStep = Ingredient | "empty"

export const unitsOf = (recipe: Recipe): number => recipe.red + recipe.yellow + recipe.blue + recipe.milk

const combine = (one: Recipe, two: Recipe): Recipe => ({
  red: one.red + two.red,
  yellow: one.yellow + two.yellow,
  blue: one.blue + two.blue,
  milk: one.milk + two.milk
})

export const addUnit = (recipe: Recipe, ingredient: Ingredient): Recipe => ({
  ...recipe,
  [ingredient]: recipe[ingredient] + 1
})

export const sameRatio = (one: Recipe, two: Recipe): boolean => {
  const first = unitsOf(one)
  const second = unitsOf(two)
  return (
    first > 0 && second > 0 && Ingredients.every((ingredient) => one[ingredient] * second === two[ingredient] * first)
  )
}

export const goalOf = (puzzle: TintPuzzle): Recipe => {
  const scale = puzzle.capacity / unitsOf(puzzle.target)
  return {
    red: puzzle.target.red * scale,
    yellow: puzzle.target.yellow * scale,
    blue: puzzle.target.blue * scale,
    milk: puzzle.target.milk * scale
  }
}

export const vesselOf = (puzzle: TintPuzzle, added: Recipe): Recipe => combine(puzzle.preset, added)

export const tintStatus = (puzzle: TintPuzzle, added: Recipe): TintStatus => {
  const mine = vesselOf(puzzle, added)
  const goal = goalOf(puzzle)
  if (Ingredients.some((ingredient) => mine[ingredient] > goal[ingredient])) {
    return "spoiled"
  }
  if (unitsOf(added) === 0) {
    return "empty"
  }
  if (!sameRatio(mine, puzzle.target)) {
    return "working"
  }
  return unitsOf(mine) >= puzzle.capacity ? "solved" : "same"
}

export const isFull = (puzzle: TintPuzzle, added: Recipe): boolean =>
  unitsOf(vesselOf(puzzle, added)) >= puzzle.capacity

export const nextTintStep = (puzzle: TintPuzzle, added: Recipe): TintStep => {
  if (tintStatus(puzzle, added) === "spoiled") {
    return "empty"
  }
  const mine = vesselOf(puzzle, added)
  const goal = goalOf(puzzle)
  const best = puzzle.droppers.reduce<{ readonly ingredient: Ingredient; readonly need: number } | null>(
    (most, ingredient) => {
      const need = goal[ingredient] - mine[ingredient]
      return need > 0 && (most === null || need > most.need) ? { ingredient, need } : most
    },
    null
  )
  return best === null ? "empty" : best.ingredient
}

export const toDrops = (recipe: Recipe): Drops => ({
  red: recipe.red,
  yellow: recipe.yellow,
  blue: recipe.blue,
  white: recipe.milk,
  black: 0
})

export const unitsInOrder = (recipe: Recipe): ReadonlyArray<Ingredient> =>
  Ingredients.flatMap((ingredient) => Array.from({ length: recipe[ingredient] }, () => ingredient))

const pick = <A>(items: Arr.NonEmptyReadonlyArray<A>, random: Random): A =>
  items[Math.floor(random() * items.length)] ?? items[0]

const recipeOf = (parts: Partial<Recipe>): Recipe => ({ ...EmptyRecipe, ...parts })

const twoPaints = (random: Random): readonly [Ingredient, Ingredient] => {
  const [one = "red", two = "blue"] = shuffle(PaintIngredients, random)
  return [one, two]
}

const withSecond = (paint: Ingredient, random: Random): ReadonlyArray<Ingredient> => {
  const others = PaintIngredients.filter((other) => other !== paint)
  return shuffle(Arr.isReadonlyArrayNonEmpty(others) ? [paint, pick(others, random)] : [paint], random)
}

export const TintLevelCount = 9

export const tintPuzzle = (level: number, random: Random): TintPuzzle => {
  switch (clamp(level, 1, TintLevelCount)) {
    case 1: {
      const paint = pick<Ingredient>(["red", "blue"], random)
      const drops = randomInt(random, 1, 2)
      return {
        target: recipeOf({ [paint]: drops, milk: 2 }),
        preset: recipeOf({ milk: 2 }),
        capacity: 2 + drops,
        droppers: [paint],
        showRecipe: true
      }
    }
    case 2: {
      const paint = pick(PaintIngredients, random)
      const drops = randomInt(random, 1, 3)
      return {
        target: recipeOf({ [paint]: drops, milk: 2 }),
        preset: recipeOf({ milk: 2 }),
        capacity: 2 + drops,
        droppers: [paint],
        showRecipe: true
      }
    }
    case 3: {
      const paint = pick(PaintIngredients, random)
      const drops = randomInt(random, 1, 4)
      const milk = randomInt(random, 1, 2)
      return {
        target: recipeOf({ [paint]: drops, milk }),
        preset: recipeOf({ milk }),
        capacity: milk + drops,
        droppers: withSecond(paint, random),
        showRecipe: true
      }
    }
    case 4: {
      const [one, two] = twoPaints(random)
      const total = randomInt(random, 2, 3)
      const first = total === 2 ? 1 : randomInt(random, 1, 2)
      return {
        target: recipeOf({ [one]: first, [two]: total - first }),
        preset: EmptyRecipe,
        capacity: total,
        droppers: shuffle([one, two], random),
        showRecipe: true
      }
    }
    case 5: {
      const [one, two] = twoPaints(random)
      const milk = randomInt(random, 1, 2)
      const first = milk === 2 ? 1 : randomInt(random, 1, 2)
      return {
        target: recipeOf({ [one]: first, [two]: 4 - milk - first, milk }),
        preset: EmptyRecipe,
        capacity: 4,
        droppers: shuffle([one, two, "milk"], random),
        showRecipe: true
      }
    }
    case 6: {
      const [one, two] = twoPaints(random)
      const shape = pick(
        [
          { first: 1, second: 1, milk: 1 },
          { first: 2, second: 1, milk: 0 },
          { first: 1, second: 1, milk: 2 },
          { first: 2, second: 1, milk: 1 },
          { first: 3, second: 1, milk: 0 }
        ],
        random
      )
      const total = shape.first + shape.second + shape.milk
      return {
        target: recipeOf({ [one]: shape.first, [two]: shape.second, milk: shape.milk }),
        preset: EmptyRecipe,
        capacity: total,
        droppers: shuffle([one, two, "milk"], random),
        showRecipe: false
      }
    }
    case 7: {
      const paint = pick(PaintIngredients, random)
      const shape = pick(
        [
          { paint: 1, milk: 1 },
          { paint: 1, milk: 2 },
          { paint: 2, milk: 1 }
        ],
        random
      )
      return {
        target: recipeOf({ [paint]: shape.paint, milk: shape.milk }),
        preset: EmptyRecipe,
        capacity: (shape.paint + shape.milk) * 2,
        droppers: shuffle([paint, "milk"], random),
        showRecipe: true
      }
    }
    case 8: {
      const paint = pick(PaintIngredients, random)
      const shape = pick(
        [
          { paint: 1, milk: 1, scale: 3 },
          { paint: 1, milk: 1, scale: 4 },
          { paint: 1, milk: 2, scale: 2 },
          { paint: 2, milk: 1, scale: 2 },
          { paint: 1, milk: 3, scale: 2 }
        ],
        random
      )
      return {
        target: recipeOf({ [paint]: shape.paint, milk: shape.milk }),
        preset: EmptyRecipe,
        capacity: (shape.paint + shape.milk) * shape.scale,
        droppers: shuffle([...withSecond(paint, random), "milk"], random),
        showRecipe: true
      }
    }
    default: {
      const [one, two] = twoPaints(random)
      const shape = pick(
        [
          { first: 1, second: 1, milk: 1, scale: 2 },
          { first: 2, second: 1, milk: 0, scale: 2 },
          { first: 1, second: 1, milk: 2, scale: 2 },
          { first: 1, second: 1, milk: 0, scale: 3 },
          { first: 1, second: 1, milk: 0, scale: 4 }
        ],
        random
      )
      return {
        target: recipeOf({ [one]: shape.first, [two]: shape.second, milk: shape.milk }),
        preset: EmptyRecipe,
        capacity: (shape.first + shape.second + shape.milk) * shape.scale,
        droppers: shuffle([one, two, "milk"], random),
        showRecipe: false
      }
    }
  }
}

export const needsPourOut = (status: TintStatus, full: boolean): boolean =>
  status === "spoiled" || (full && status !== "solved")

export const hintAfterDrop = (status: TintStatus, full: boolean): "empty" | null =>
  status === "spoiled" || (status === "working" && full) ? "empty" : null

export const jarColor = (recipe: Recipe): string | null => mixPaint(toDrops(recipe), PaintCorners)
