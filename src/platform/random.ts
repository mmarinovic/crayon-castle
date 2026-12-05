import { GalleryItemId } from "../domain/ids.ts"

export const freshGalleryItemId = (): GalleryItemId => GalleryItemId.make(crypto.randomUUID())
