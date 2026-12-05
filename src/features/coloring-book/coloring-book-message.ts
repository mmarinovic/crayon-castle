import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { SaveFailureReason } from "../../domain/host.ts"
import { BookPaper } from "../../services/coloring-book-store.ts"
import { PageKey } from "../../domain/ids.ts"

export const BookScreen = Schema.Literals(["books", "pages", "cover", "print"])
export type BookScreen = typeof BookScreen.Type

export const BookStep = Schema.Literals(["pages", "cover", "print"])
export type BookStep = typeof BookStep.Type

export const ColoringBookMessage = UiSchema.TaggedEnum({
  ClickedNewBook: {},
  ClickedOpenBook: { id: Schema.String },
  ClickedEditBook: { id: Schema.String },
  ClickedDeleteBook: { id: Schema.String },
  ClickedConfirmDelete: {},
  RequestedCloseDelete: {},
  ClickedMyBooks: {},
  ClickedStep: { step: BookStep },
  PickedShelf: { shelf: Schema.String },
  ToggledPage: { key: PageKey },
  ClickedMovePage: { key: PageKey, offset: Schema.Number },
  ClickedRemovePage: { key: PageKey },
  UpdatedTitle: { title: Schema.String },
  UpdatedName: { name: Schema.String },
  PickedCover: { key: PageKey },
  PickedTheme: { theme: Schema.String },
  PickedPaper: { paper: BookPaper },
  ToggledBelongsTo: { on: Schema.Boolean },
  ClickedPreviousSheet: {},
  ClickedNextSheet: {},
  ClickedPrint: {},
  ClickedSaveImages: {},
  ClickedFinish: {},
  SucceededSaveColoringBook: { id: Schema.String },
  FailedSaveColoringBook: {},
  SucceededSaveColoringBookImages: { count: Schema.Number },
  FailedSaveColoringBookImages: { reason: SaveFailureReason }
})
export type ColoringBookMessage = typeof ColoringBookMessage.Type
