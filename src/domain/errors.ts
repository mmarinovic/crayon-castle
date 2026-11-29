import { Schema } from "effect"
import { SaveFailureReason } from "./host.ts"

export class StorageFull extends Schema.TaggedError<StorageFull>()("StorageFull", {
  key: Schema.String
}) {}

export class ImageLoadFailed extends Schema.TaggedError<ImageLoadFailed>()("ImageLoadFailed", {
  source: Schema.String
}) {}

export class BoardNotReady extends Schema.TaggedError<BoardNotReady>()("BoardNotReady", {}) {}

export class SaveFailed extends Schema.TaggedError<SaveFailed>()("SaveFailed", {
  reason: SaveFailureReason
}) {}

export class UnknownPicture extends Schema.TaggedError<UnknownPicture>()("UnknownPicture", {
  pictureId: Schema.String
}) {}
