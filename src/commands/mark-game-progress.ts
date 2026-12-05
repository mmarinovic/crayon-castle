import { Command } from "@effect/ui"
import { Effect, Layer } from "effect"
import { GameId } from "../domain/castle.ts"
import { ProgressMark, levelMark } from "../domain/progress.ts"
import type { FinishedRound } from "../engine/level-session.ts"
import { GameProgressTag, ListGameProgress } from "../queries/list-game-progress.ts"
import { GameProgress } from "../services/game-progress.ts"

export class MarkGameProgress extends Command.Service<MarkGameProgress>()("games/MarkGameProgress", {
  args: { game: GameId, mark: ProgressMark },
  invalidates: () => [GameProgressTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const progress = yield* GameProgress
      return ({ game, mark }) =>
        progress
          .mark(game, mark)
          .pipe(Effect.catchTags({ StorageFull: () => Effect.void, StorageUnavailable: () => Effect.void }))
    })
  )
}

export const GameProgressLayer = Layer.mergeAll(MarkGameProgress.layer, ListGameProgress.layer)

export type MarkGameProgressCommand = ReturnType<typeof MarkGameProgress.make>

export const markLevel = (game: GameId, level: number): MarkGameProgressCommand =>
  MarkGameProgress.make({ game, mark: levelMark(level) })

export const markLevelUp = (game: GameId, round: FinishedRound): ReadonlyArray<MarkGameProgressCommand> =>
  round.move === "up" ? [markLevel(game, round.session.level)] : []
