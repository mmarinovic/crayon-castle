import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { InstallOutcome, SaveFailureReason } from "../../domain/host.ts"
import { ThemeFilter } from "../../domain/preferences.ts"
import { LanguageCode } from "../../domain/language.ts"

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
  ClickedPicture: { pictureId: Schema.String },
  ClickedGalleryItem: { id: Schema.String },
  RequestedCloseViewer: {},
  ClickedSaveGalleryItem: {},
  ClickedPrintGalleryItem: {},
  SucceededSaveGalleryItem: {},
  FailedSaveGalleryItem: { reason: SaveFailureReason },
  ClickedDeleteGalleryItem: {},
  ClickedConfirmDeleteGalleryItem: {},
  ChoseImportFiles: { files: Schema.Array(Schema.instanceOf(File)) },
  SucceededImportPicture: { pictureId: Schema.String },
  FailedImportPicture: {},
  ClickedInstall: {},
  ToggledLanguageMenu: {},
  PickedLanguage: { language: LanguageCode },
  CompletedRequestInstall: { outcome: InstallOutcome }
})
export type LibraryMessage = typeof LibraryMessage.Type

export const LibraryEvents = UiSchema.TaggedEnum({
  Picked: { pictureId: Schema.String },
  PickedTheme: { theme: ThemeFilter },
  RequestedLanguage: { language: LanguageCode }
})
export type LibraryEvents = typeof LibraryEvents.Type
