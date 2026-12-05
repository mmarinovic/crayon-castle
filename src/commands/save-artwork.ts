import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import { SaveFailed } from "../domain/errors.ts"
import { canvasToBlob, fileNameFor, resizeCanvas } from "../platform/images.ts"
import type { GalleryStore } from "../services/gallery-store.ts"
import type { Host } from "../services/host.ts"
import type { PictureId } from "../domain/ids.ts"
import { freshGalleryItemId } from "../platform/random.ts"
import type { StorageError } from "../domain/errors.ts"

export const galleryImage = (canvas: HTMLCanvasElement): string =>
  resizeCanvas(canvas, AppConfig.gallery.imageSize).toDataURL(
    AppConfig.gallery.imageType,
    AppConfig.gallery.imageQuality
  )

export const saveToGallery = (
  gallery: GalleryStore["Service"],
  entry: { readonly pictureId: PictureId; readonly name: string; readonly image: string }
): Effect.Effect<{ readonly image: string; readonly droppedOldest: boolean }, StorageError> =>
  gallery
    .add({
      id: freshGalleryItemId(),
      pictureId: entry.pictureId,
      name: entry.name,
      savedAt: Date.now(),
      image: entry.image
    })
    .pipe(Effect.map((added) => ({ image: entry.image, droppedOldest: added.droppedOldest })))

export const exportFile = (
  host: Host["Service"],
  canvas: HTMLCanvasElement,
  name: string
): Effect.Effect<void, SaveFailed> =>
  canvasToBlob(canvas, AppConfig.download.imageType).pipe(
    Effect.catchTag("CanvasExportFailed", () => Effect.fail(new SaveFailed({ reason: "unavailable" }))),
    Effect.flatMap((blob) => host.saveFile(fileNameFor(name, AppConfig.download.fileSuffix), blob))
  )
