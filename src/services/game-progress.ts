import { Context, Effect, Layer, Option, Schema } from "effect"
import { StorageKeys } from "../constants/storage-keys.ts"
import type { GameId } from "../domain/castle.ts"
import type { StorageError } from "../domain/errors.ts"
import { StoredProgress, StoredProgressMark } from "../domain/progress.ts"
import type { ProgressMark } from "../domain/progress.ts"
import { KeyValueStore } from "./key-value-store.ts"

const ProgressJson = Schema.fromJsonString(StoredProgress)
const decodeProgress = Schema.decodeUnknownOption(ProgressJson)
const encodeProgress = Schema.encodeSync(ProgressJson)
const encodeMark = Schema.encodeSync(StoredProgressMark)

export class GameProgress extends Context.Service<
  GameProgress,
  {
    done(game: GameId): Effect.Effect<ReadonlyArray<ProgressMark>>
    mark(game: GameId, mark: ProgressMark): Effect.Effect<void, StorageError>
  }
>()("games/GameProgress") {
  static readonly layer = Layer.effect(
    GameProgress,
    Effect.gen(function* () {
      const store = yield* KeyValueStore
      const done = (game: GameId): Effect.Effect<ReadonlyArray<ProgressMark>> =>
        store.get(StorageKeys.progress(game)).pipe(
          Effect.map((raw) =>
            raw.pipe(
              Option.flatMap(decodeProgress),
              Option.getOrElse((): ReadonlyArray<ProgressMark> => [])
            )
          )
        )
      return GameProgress.of({
        done,
        mark: (game, mark) =>
          done(game).pipe(
            Effect.flatMap((marks) =>
              marks.some((done) => encodeMark(done) === encodeMark(mark))
                ? Effect.void
                : store.set(StorageKeys.progress(game), encodeProgress([...marks, mark]))
            )
          )
      })
    })
  )
}
