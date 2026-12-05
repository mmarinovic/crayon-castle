import { Query } from "@effect/ui"
import { Effect } from "effect"
import { AsyncResult } from "effect/reactivity"
import { AppConfig } from "../config.ts"
import { SavedAgeBand, SneakyMoodAgeBand } from "../services/sneaky-mood-age-band.ts"
import type { AgeBand } from "../domain/age-band.ts"
import { SneakyMoodGame } from "../domain/castle.ts"
import type { LevelSession } from "../engine/level-session.ts"

export const SneakyMoodAgeBandTag = Query.Tag("sneaky-mood-age-band")

export class GetSneakyMoodAgeBand extends Query.Service<GetSneakyMoodAgeBand>()("games/GetSneakyMoodAgeBand", {
  args: { game: SneakyMoodGame },
  staleTime: AppConfig.queryStaleTimeMs,
  success: SavedAgeBand,
  tags: [SneakyMoodAgeBandTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const bands = yield* SneakyMoodAgeBand
      return ({ game }) => bands.get(game)
    })
  )
}

export const withRememberedAge = <Session extends LevelSession>(
  session: Session,
  remembered: AsyncResult.AsyncResult<AgeBand | null, unknown>
): Session => ({ ...session, band: session.band ?? AsyncResult.getOrElse(remembered, (): AgeBand | null => null) })
