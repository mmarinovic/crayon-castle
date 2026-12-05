import { AppConfig } from "../config.ts"
import { PictureId } from "../domain/ids.ts"
import type { Picture } from "../domain/picture.ts"
import { BuiltInPictures } from "../generated/catalog.ts"
import { runsAsClaudeArtifact } from "../platform/claude.ts"

const folder = (): string => (runsAsClaudeArtifact() ? AppConfig.art.relativeFolder : AppConfig.art.folder)

const pictureArtUrl = (id: string, version: string): string => `${folder()}${id}.svg?v=${version}`

const exampleArtUrl = (id: string, version: string, type: "webp" | "png"): string =>
  `${folder()}${AppConfig.art.examplesFolder}${id}.${type}?v=${version}`

const guideArtUrl = (id: string, version: string): string =>
  `${folder()}${AppConfig.art.guidesFolder}${id}.svg?v=${version}`

const coverArtUrl = (id: string, version: string): string =>
  `${folder()}${AppConfig.art.coversFolder}${id}.svg?v=${version}`

export const Pictures: ReadonlyArray<Picture> = BuiltInPictures.map((entry) => ({
  ...entry,
  id: PictureId.make(entry.id),
  art: pictureArtUrl(entry.id, entry.version),
  example: entry.example === null ? null : exampleArtUrl(entry.id, entry.example, "webp"),
  exampleThumb: entry.example === null ? null : exampleArtUrl(entry.id, entry.example, "png"),
  guide: entry.guide === null ? null : guideArtUrl(entry.id, entry.guide)
}))

export const findPicture = (id: string): Picture | undefined => Pictures.find((picture) => picture.id === id)

export const coverUrl = (picture: Picture): string => coverArtUrl(picture.id, picture.version)
