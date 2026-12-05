import { Query } from "@effect/ui"
import { Effect } from "effect"
import { AsyncResult } from "effect/reactivity"
import { AppConfig } from "../config.ts"
import { GameId } from "../domain/castle.ts"
import { GameProgressMarks } from "../domain/progress.ts"
import type { ProgressMark } from "../domain/progress.ts"
import { GameProgress } from "../services/game-progress.ts"

export const GameProgressTag = Query.Tag("game-progress")

export class ListGameProgress extends Query.Service<ListGameProgress>()("games/ListGameProgress", {
  args: { game: GameId },
  staleTime: AppConfig.queryStaleTimeMs,
  success: GameProgressMarks,
  tags: [GameProgressTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const progress = yield* GameProgress
      return ({ game }) => progress.done(game)
    })
  )
}

export const savedMarks = <E>(
  progress: AsyncResult.AsyncResult<ReadonlyArray<ProgressMark>, E>
): ReadonlyArray<ProgressMark> => AsyncResult.getOrElse(progress, (): ReadonlyArray<ProgressMark> => [])
