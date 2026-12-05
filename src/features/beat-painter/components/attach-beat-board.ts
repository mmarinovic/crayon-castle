import { Mount } from "@effect/ui"
import { Effect, Queue, Schema, Stream } from "effect"
import { FreeStage, pinStage, untilPlaced } from "../../../board/fit-stage.ts"
import { AppConfig } from "../../../config.ts"
import { retime, startClock } from "../../../engine/beat-painter.ts"
import { BeatPainterMusic } from "../../../services/beat-painter-music.ts"
import { PaintToys } from "../../../services/paint-toys.ts"
import { BeatBoard } from "../../../board/beat-board.ts"
import type { BeatBoardEvent } from "../../../board/beat-board.ts"

export const BeatSettings = Schema.Struct({
  ink: Schema.String,
  bpm: Schema.Number,
  window: Schema.Number,
  song: Schema.Number,
  playing: Schema.Boolean,
  sound: Schema.Boolean
})
export type BeatSettings = typeof BeatSettings.Type

const apply = (
  board: BeatBoard,
  music: typeof BeatPainterMusic.Service,
  before: BeatSettings | null,
  next: BeatSettings
) =>
  Effect.gen(function* () {
    board.setInk(next.ink)
    if (!next.playing) {
      board.setClock(null, next.window)
      if (before?.playing === true) {
        yield* music.stop
      }
      return
    }
    const current = board.clock()
    if (before === null || !before.playing || before.song !== next.song || current === null) {
      const clock = startClock(performance.now(), next.bpm, AppConfig.beatPainter.lead)
      board.setClock(clock, next.window)
      yield* music.follow(clock, next.sound)
      return
    }
    if (before.bpm !== next.bpm) {
      const clock = retime(current, performance.now(), next.bpm)
      board.setClock(clock, next.window)
      yield* music.follow(clock, next.sound)
      return
    }
    board.setClock(current, next.window)
    if (before.sound !== next.sound) {
      yield* music.audible(next.sound)
    }
  })

export const AttachBeatBoard = Mount.makeStream(
  "AttachBeatBoard",
  { args: { settings: BeatSettings } },
  (node: HTMLElement, { settings }, changes) =>
    Stream.callback<BeatBoardEvent, never, PaintToys | BeatPainterMusic>(
      Effect.fnUntraced(function* (queue) {
        const toys = yield* PaintToys
        const music = yield* BeatPainterMusic
        const events = yield* Queue.unbounded<BeatBoardEvent>()
        yield* untilPlaced(node)
        const attached = yield* toys
          .attach(() => {
            const { width, height } = pinStage(node, FreeStage)
            return BeatBoard.make({
              host: node,
              width,
              height,
              ink: settings.ink,
              onEvent: (event) => Queue.offerUnsafe(events, event)
            })
          })
          .pipe(Effect.orDie)
        yield* Effect.addFinalizer(() => music.stop)
        yield* Stream.fromQueue(events).pipe(
          Stream.runForEach((event) =>
            (event._tag === "Tapped" ? music.chime(event.kind, event.beat) : Effect.void).pipe(
              Effect.andThen(Effect.sync(() => Queue.offerUnsafe(queue, event)))
            )
          ),
          Effect.forkScoped
        )
        let current = settings
        yield* apply(attached, music, null, settings)
        yield* Stream.runForEach(changes, (args) => {
          const before = current
          current = args.settings
          return apply(attached, music, before, args.settings)
        }).pipe(Effect.forkScoped)
      })
    )
)
