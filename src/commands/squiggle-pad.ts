import { Command } from "@effect/ui"
import { Effect, Layer, Schema } from "effect"
import { captioned } from "../board/squiggle-pad.ts"
import { composeStrip } from "../board/story-strip.ts"
import { AppConfig } from "../config.ts"
import { GalleryMat } from "../constants/palette.ts"
import { SaveFailed } from "../domain/errors.ts"
import { GalleryTag } from "../domain/gallery.ts"
import { dataUrlToBlob, fileNameFor, squareCanvas } from "../platform/images.ts"
import { GetHostFeatures } from "../queries/get-host-features.ts"
import { GalleryStore } from "../services/gallery-store.ts"
import { Host } from "../services/host.ts"
import { SquigglePads } from "../services/squiggle-pads.ts"
import { PlayCue } from "./play-cue.ts"
import { PrintImage } from "./print-image.ts"
import { exportFile, galleryImage } from "./save-artwork.ts"
import { PictureId } from "../domain/ids.ts"
import { freshGalleryItemId } from "../platform/random.ts"

class SquiggleNotSaved extends Schema.TaggedError<SquiggleNotSaved>()("SquiggleNotSaved", {}) {}

const FinishedSquiggle = Schema.Struct({ image: Schema.String, droppedOldest: Schema.Boolean })

const FinishedStrip = Schema.Struct({
  image: Schema.String,
  drawing: Schema.String,
  droppedOldest: Schema.Boolean
})

export class UndoSquiggle extends Command.Service<UndoSquiggle>()("draw/UndoSquiggle", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* SquigglePads
      return () => pads.undo
    })
  )
}

export class ClearSquiggle extends Command.Service<ClearSquiggle>()("draw/ClearSquiggle", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* SquigglePads
      return () => pads.clear
    })
  )
}

export class KeepSquiggle extends Command.Service<KeepSquiggle>()("draw/KeepSquiggle", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* SquigglePads
      return () => pads.keep
    })
  )
}

export class WipeSquiggle extends Command.Service<WipeSquiggle>()("draw/WipeSquiggle", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* SquigglePads
      return () => pads.wipe
    })
  )
}

export class FinishSquiggleArt extends Command.Service<FinishSquiggleArt>()("draw/FinishSquiggleArt", {
  args: { pictureId: PictureId, name: Schema.String, caption: Schema.String },
  success: FinishedSquiggle,
  error: SquiggleNotSaved,
  invalidates: () => [GalleryTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* SquigglePads
      const gallery = yield* GalleryStore
      return ({ pictureId, name, caption }) =>
        Effect.gen(function* () {
          const canvas = yield* captioned(yield* pads.compose, caption)
          const image = galleryImage(squareCanvas(canvas, GalleryMat))
          const added = yield* gallery.add({ id: freshGalleryItemId(), pictureId, name, savedAt: Date.now(), image })
          return { image, droppedOldest: added.droppedOldest }
        }).pipe(Effect.mapError(() => new SquiggleNotSaved()))
    })
  )
}

export class SaveSquiggleArt extends Command.Service<SaveSquiggleArt>()("draw/SaveSquiggleArt", {
  args: { name: Schema.String, caption: Schema.String },
  success: Schema.Void,
  error: SaveFailed
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* SquigglePads
      const host = yield* Host
      return ({ name, caption }) =>
        pads.compose.pipe(
          Effect.flatMap((canvas) => captioned(canvas, caption)),
          Effect.mapError(() => new SaveFailed({ reason: "unavailable" })),
          Effect.flatMap((canvas) => exportFile(host, canvas, name))
        )
    })
  )
}

export class FinishStoryStrip extends Command.Service<FinishStoryStrip>()("learn/FinishStoryStrip", {
  args: {
    pictureId: PictureId,
    name: Schema.String,
    storyId: Schema.String,
    blank: Schema.Number,
    slots: Schema.Number
  },
  success: FinishedStrip,
  error: SquiggleNotSaved,
  invalidates: () => [GalleryTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pads = yield* SquigglePads
      const gallery = yield* GalleryStore
      return ({ pictureId, name, storyId, blank, slots }) =>
        Effect.gen(function* () {
          const drawingCanvas = yield* pads.compose
          const drawing = drawingCanvas.toDataURL(AppConfig.gallery.imageType, AppConfig.gallery.imageQuality)
          const strip = yield* composeStrip(storyId, blank, slots, drawingCanvas)
          const image = galleryImage(squareCanvas(strip, GalleryMat))
          const added = yield* gallery.add({ id: freshGalleryItemId(), pictureId, name, savedAt: Date.now(), image })
          return { image, drawing, droppedOldest: added.droppedOldest }
        }).pipe(Effect.mapError(() => new SquiggleNotSaved()))
    })
  )
}

export class SaveStoryStrip extends Command.Service<SaveStoryStrip>()("learn/SaveStoryStrip", {
  args: { name: Schema.String, image: Schema.String },
  success: Schema.Void,
  error: SaveFailed
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const host = yield* Host
      return ({ name, image }) =>
        dataUrlToBlob(image).pipe(
          Effect.catchTag("ImageLoadFailed", () => Effect.fail(new SaveFailed({ reason: "unavailable" }))),
          Effect.flatMap((blob) => host.saveFile(fileNameFor(name, AppConfig.download.galleryFileSuffix), blob))
        )
    })
  )
}

export const SquigglePadLayer = Layer.mergeAll(
  UndoSquiggle.layer,
  ClearSquiggle.layer,
  KeepSquiggle.layer,
  WipeSquiggle.layer,
  FinishSquiggleArt.layer,
  SaveSquiggleArt.layer,
  FinishStoryStrip.layer,
  SaveStoryStrip.layer,
  PlayCue.layer,
  PrintImage.layer,
  GetHostFeatures.layer
).pipe(Layer.provideMerge(SquigglePads.layer))
