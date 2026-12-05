import { Schema } from "effect"
import { SaveFailureReason } from "./host.ts"
import { PictureId } from "./ids.ts"
import { LanguageCode } from "./language.ts"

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
  pictureId: PictureId
}) {}

export class CanvasContextUnavailable extends Schema.TaggedError<CanvasContextUnavailable>()(
  "CanvasContextUnavailable",
  {}
) {}

export class CanvasExportFailed extends Schema.TaggedError<CanvasExportFailed>()("CanvasExportFailed", {}) {}

export class StorageUnavailable extends Schema.TaggedError<StorageUnavailable>()("StorageUnavailable", {
  key: Schema.String
}) {}

export class VoiceUnavailable extends Schema.TaggedError<VoiceUnavailable>()("VoiceUnavailable", {
  language: LanguageCode
}) {}

const AudioUnavailableReason = Schema.Literals(["unsupported", "asleep", "failed"])
type AudioUnavailableReason = typeof AudioUnavailableReason.Type

export class AudioUnavailable extends Schema.TaggedError<AudioUnavailable>()("AudioUnavailable", {
  reason: AudioUnavailableReason
}) {}

export type StorageError = StorageFull | StorageUnavailable
