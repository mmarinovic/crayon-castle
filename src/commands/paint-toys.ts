import { Command } from "@effect/ui"
import { Effect, Layer, Queue, Schema, Stream } from "effect"
import { FreeStage, pinStage, untilPlaced } from "../board/fit-stage.ts"
import type { StageShape } from "../board/fit-stage.ts"
import { SaveFailed } from "../domain/errors.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import { GalleryMat } from "../constants/palette.ts"
import { GalleryTag } from "../domain/gallery.ts"
import { squareCanvas } from "../platform/images.ts"
import { GetHostFeatures } from "../queries/get-host-features.ts"
import { GalleryStore } from "../services/gallery-store.ts"
import { Host } from "../services/host.ts"
import { PaintToys } from "../services/paint-toys.ts"
import type { PaintToy, ToyOptions, ToySettings, ToyState } from "../services/paint-toys.ts"
import { PlayCue } from "./play-cue.ts"
import { PrintImage } from "./print-image.ts"
import { exportFile, galleryImage, saveToGallery } from "./save-artwork.ts"
import { PictureId } from "../domain/ids.ts"

class ToyArtNotSaved extends Schema.TaggedError<ToyArtNotSaved>()("ToyArtNotSaved", {}) {}

const FinishedToyArt = Schema.Struct({ image: Schema.String, droppedOldest: Schema.Boolean })

export const attachToy = <S extends ToySettings>(
  node: HTMLElement,
  settings: S,
  changes: Stream.Stream<{ readonly settings: S }>,
  make: (options: ToyOptions<S>) => Effect.Effect<PaintToy, CanvasContextUnavailable>,
  shape: StageShape = FreeStage
): Stream.Stream<ToyState, never, PaintToys> =>
  Stream.callback<ToyState, never, PaintToys>(
    Effect.fnUntraced(function* (queue) {
      const toys = yield* PaintToys
      yield* untilPlaced(node)
      yield* toys
        .attach(() => {
          const { width, height } = pinStage(node, shape)
          return make({ host: node, width, height, settings, onChange: (state) => Queue.offerUnsafe(queue, state) })
        })
        .pipe(Effect.orDie)
      yield* Stream.runForEach(changes, (args) => toys.configure(args.settings)).pipe(Effect.forkScoped)
    })
  )

export class UndoToy extends Command.Service<UndoToy>()("paint/UndoToy", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const toys = yield* PaintToys
      return () => toys.undo
    })
  )
}

export class ClearToy extends Command.Service<ClearToy>()("paint/ClearToy", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const toys = yield* PaintToys
      return () => toys.clear
    })
  )
}

export class FinishToyArt extends Command.Service<FinishToyArt>()("paint/FinishToyArt", {
  args: { pictureId: PictureId, name: Schema.String },
  success: FinishedToyArt,
  error: ToyArtNotSaved,
  invalidates: () => [GalleryTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const toys = yield* PaintToys
      const gallery = yield* GalleryStore
      return ({ pictureId, name }) =>
        Effect.gen(function* () {
          const canvas = yield* toys.compose
          return yield* saveToGallery(gallery, {
            pictureId,
            name,
            image: galleryImage(squareCanvas(canvas, GalleryMat))
          })
        }).pipe(Effect.mapError(() => new ToyArtNotSaved()))
    })
  )
}

export class SaveToyArt extends Command.Service<SaveToyArt>()("paint/SaveToyArt", {
  args: { name: Schema.String },
  success: Schema.Void,
  error: SaveFailed
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const toys = yield* PaintToys
      const host = yield* Host
      return ({ name }) =>
        toys.compose.pipe(
          Effect.mapError(() => new SaveFailed({ reason: "unavailable" })),
          Effect.flatMap((canvas) => exportFile(host, canvas, name))
        )
    })
  )
}

export const PaintToyLayer = Layer.mergeAll(
  UndoToy.layer,
  ClearToy.layer,
  FinishToyArt.layer,
  SaveToyArt.layer,
  PlayCue.layer,
  PrintImage.layer,
  GetHostFeatures.layer
).pipe(Layer.provideMerge(PaintToys.layer))
