import { Command } from "@effect/ui"
import { Effect, Layer, Schema } from "effect"
import { GalleryMat } from "../constants/palette.ts"
import { SaveFailed } from "../domain/errors.ts"
import { GalleryTag } from "../domain/gallery.ts"
import { squareCanvas } from "../platform/images.ts"
import { GetHostFeatures } from "../queries/get-host-features.ts"
import { GalleryStore } from "../services/gallery-store.ts"
import { Host } from "../services/host.ts"
import { SymmetryPads } from "../services/symmetry-pads.ts"
import { PlayCue } from "./play-cue.ts"
import { PrintImage } from "./print-image.ts"
import { exportFile, galleryImage, saveToGallery } from "./save-artwork.ts"
import { PictureId } from "../domain/ids.ts"

export class DrawingNotSaved extends Schema.TaggedError<DrawingNotSaved>()("DrawingNotSaved", {}) {}

export const FinishedDrawing = Schema.Struct({ image: Schema.String, droppedOldest: Schema.Boolean })
export type FinishedDrawing = typeof FinishedDrawing.Type

export class UndoPadStroke extends Command.Service<UndoPadStroke>()("draw/UndoPadStroke", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* SymmetryPads
      return () => pads.undo
    })
  )
}

export class ClearPad extends Command.Service<ClearPad>()("draw/ClearPad", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* SymmetryPads
      return () => pads.clear
    })
  )
}

export class RevealPad extends Command.Service<RevealPad>()("draw/RevealPad", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* SymmetryPads
      return () => pads.revealAll
    })
  )
}

export class FinishPadDrawing extends Command.Service<FinishPadDrawing>()("draw/FinishPadDrawing", {
  args: { pictureId: PictureId, name: Schema.String },
  success: FinishedDrawing,
  error: DrawingNotSaved,
  invalidates: () => [GalleryTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* SymmetryPads
      const gallery = yield* GalleryStore
      return ({ pictureId, name }) =>
        Effect.gen(function* () {
          const canvas = yield* pads.compose
          return yield* saveToGallery(gallery, {
            pictureId,
            name,
            image: galleryImage(squareCanvas(canvas, GalleryMat))
          })
        }).pipe(Effect.mapError(() => new DrawingNotSaved()))
    })
  )
}

export class SavePadDrawing extends Command.Service<SavePadDrawing>()("draw/SavePadDrawing", {
  args: { name: Schema.String },
  success: Schema.Void,
  error: SaveFailed
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* SymmetryPads
      const host = yield* Host
      return ({ name }) =>
        pads.compose.pipe(
          Effect.mapError(() => new SaveFailed({ reason: "unavailable" })),
          Effect.flatMap((canvas) => exportFile(host, canvas, name))
        )
    })
  )
}

export const SymmetryPadLayer = Layer.mergeAll(
  UndoPadStroke.layer,
  ClearPad.layer,
  RevealPad.layer,
  FinishPadDrawing.layer,
  SavePadDrawing.layer,
  PlayCue.layer,
  PrintImage.layer,
  GetHostFeatures.layer
).pipe(Layer.provideMerge(SymmetryPads.layer))
