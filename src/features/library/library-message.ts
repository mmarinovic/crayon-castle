import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { SaveFailureReason } from "../../domain/host.ts"
import { ThemeFilter } from "../../domain/preferences.ts"
import { PictureId, GalleryItemId } from "../../domain/ids.ts"

export const LibraryTab = Schema.Literals(["pictures", "gallery"])
export type LibraryTab = typeof LibraryTab.Type

export const ImportStatus = Schema.Literals(["idle", "working", "failed"])
export type ImportStatus = typeof ImportStatus.Type

export const LibraryMessage = UiSchema.TaggedEnum({
  SelectedTab: { tab: LibraryTab },
  UpdatedSearch: { query: Schema.String },
  ClickedClearSearch: {},
  ClickedHome: {},
  ClickedClearAll: {},
  RequestedCloseClearAll: {},
  ClickedConfirmClearAll: {},
  PickedTheme: { theme: ThemeFilter },
  ClickedPicture: { pictureId: PictureId },
  ClickedGalleryItem: { id: GalleryItemId },
  RequestedCloseViewer: {},
  ClickedSaveGalleryItem: {},
  ClickedPrintGalleryItem: {},
  SucceededSaveGalleryItem: {},
  FailedSaveGalleryItem: { reason: SaveFailureReason },
  ClickedDeleteGalleryItem: {},
  ClickedConfirmDeleteGalleryItem: {},
  ChoseImportFiles: { files: Schema.Array(Schema.instanceOf(File)) },
  SucceededImportPicture: { pictureId: PictureId },
  FailedImportPicture: {}
})
export type LibraryMessage = typeof LibraryMessage.Type

export const LibraryEvents = UiSchema.TaggedEnum({
  Picked: { pictureId: PictureId },
  PickedTheme: { theme: ThemeFilter },
  RequestedCastle: {}
})
export type LibraryEvents = typeof LibraryEvents.Type
