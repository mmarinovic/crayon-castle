import { Command } from "@effect/ui"
import { Effect, Schema } from "effect"
import type { Layer } from "effect"
import { Sound } from "../services/sound.ts"

export const Cue = Schema.Literals(["blip", "pop", "fanfare"])
export type Cue = typeof Cue.Type

export class PlayCue extends Command.Service<PlayCue>()("feedback/PlayCue", {
  args: { cue: Cue }
}) {
  static readonly layer: Layer.Layer<PlayCue, never, Sound> = this.toLayer(
    Effect.gen(function* () {
      const sound = yield* Sound
      return ({ cue }) => sound[cue]
    })
  )
}

export type PlayCueCommand = ReturnType<typeof PlayCue.make>

export const cueIf = (sound: boolean, cue: Cue | null): ReadonlyArray<PlayCueCommand> =>
  sound && cue !== null ? [PlayCue.make({ cue })] : []
