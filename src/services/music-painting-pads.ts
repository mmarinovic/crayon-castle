import { Context, Effect, Layer, Option, Queue, Ref, Schema } from "effect"
import type { Scope } from "effect"
import { untilPlaced } from "../board/fit-stage.ts"
import { MusicPaintingPad } from "../board/music-painting-pad.ts"
import type { MusicPadState } from "../board/music-painting-pad.ts"
import { AppConfig } from "../config.ts"
import { BoardNotReady } from "../domain/errors.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import { Songs } from "../constants/music-painting-songs.ts"
import type { SongId } from "../constants/music-painting-songs.ts"
import { frequencyFor, InstrumentIds, laneSemitones, songColumns, songMarks, Tempos } from "../engine/music-painting.ts"
import type { InstrumentId } from "../engine/music-painting.ts"
import { MusicPaintingSynth } from "./music-painting-synth.ts"
import type { SynthNote } from "./music-painting-synth.ts"

export const MusicSettings = Schema.Struct({
  instrument: Schema.Literals(InstrumentIds),
  tempo: Schema.Literals(Tempos),
  playing: Schema.Boolean,
  sound: Schema.Boolean
})
export type MusicSettings = typeof MusicSettings.Type

export interface MusicAttachOptions {
  readonly host: HTMLElement
  readonly settings: MusicSettings
  readonly onChange: (state: MusicPadState) => void
}

export class MusicPaintingPads extends Context.Service<
  MusicPaintingPads,
  {
    attach(options: MusicAttachOptions): Effect.Effect<void, CanvasContextUnavailable, Scope.Scope>
    configure(settings: MusicSettings): Effect.Effect<void>
    readonly undo: Effect.Effect<void>
    readonly clear: Effect.Effect<void>
    loadSong(song: SongId): Effect.Effect<void>
    compose(square: boolean): Effect.Effect<HTMLCanvasElement, BoardNotReady | CanvasContextUnavailable>
    preview(instrument: InstrumentId): Effect.Effect<void>
  }
>()("paint/MusicPaintingPads") {
  static readonly layer = Layer.effect(
    MusicPaintingPads,
    Effect.gen(function* () {
      const synth = yield* MusicPaintingSynth
      const current = yield* Ref.make(Option.none<MusicPaintingPad>())
      const config = AppConfig.musicPainting

      const withPad = <A>(use: (pad: MusicPaintingPad) => A): Effect.Effect<A, BoardNotReady> =>
        Ref.get(current).pipe(
          Effect.flatMap(
            Option.match({
              onNone: () => Effect.fail(new BoardNotReady()),
              onSome: (pad) => Effect.sync(() => use(pad))
            })
          )
        )

      const attach = (options: MusicAttachOptions) =>
        Effect.gen(function* () {
          const notes = yield* Queue.unbounded<SynthNote>()
          yield* Queue.take(notes).pipe(
            Effect.flatMap((note) => synth.play(note)),
            Effect.forever,
            Effect.forkScoped
          )
          const sing = (instrument: InstrumentId, semitones: number, soft: boolean): void => {
            Queue.offerUnsafe(notes, {
              instrument,
              frequency: frequencyFor(semitones, config.root),
              volume: soft ? config.paintVolume : config.noteVolume
            })
          }
          yield* untilPlaced(options.host)
          const pad = yield* Effect.acquireRelease(
            MusicPaintingPad.make({
              host: options.host,
              settings: options.settings,
              onChange: options.onChange,
              onNote: sing
            }),
            (pad) =>
              Ref.update(
                current,
                Option.filter((attached) => attached !== pad)
              ).pipe(Effect.andThen(Effect.sync(() => pad.destroy())))
          )
          yield* Ref.set(current, Option.some(pad))
        })

      return MusicPaintingPads.of({
        attach,
        configure: (settings) =>
          withPad((pad) => pad.configure(settings)).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        undo: withPad((pad) => pad.undo()).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        clear: withPad((pad) => pad.clear()).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        loadSong: (id) =>
          withPad((pad) => {
            const song = Songs[id]
            const columns = songColumns(song, config.columns)
            pad.load(songMarks(song, "major", columns), { scale: "major", columns, song: id })
          }).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        compose: (square) => withPad((pad) => pad.compose(square)).pipe(Effect.flatten),
        preview: (instrument) =>
          synth.wake.pipe(
            Effect.andThen(
              synth.play({
                instrument,
                frequency: frequencyFor(
                  laneSemitones("pentatonic", InstrumentIds.indexOf(instrument) + 2),
                  config.root
                ),
                volume: config.noteVolume
              })
            )
          )
      })
    })
  )
}
