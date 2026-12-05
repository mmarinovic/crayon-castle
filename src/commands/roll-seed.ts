import { Command } from "@effect/ui"
import { Random } from "effect"
import { SeedSpan } from "../engine/random.ts"

export const RollSeed = Command.make("RollSeed", {}, () => Random.nextIntBetween(0, SeedSpan, { halfOpen: true }))

export const rollSeed = <M>(
  completed: (rolled: { readonly seed: number }) => M
): Command.Issued<M, never, number, "Effect"> =>
  RollSeed.make({}).pipe(Command.map((seed: number) => completed({ seed })))
