import type { PictureId } from "../domain/ids.ts"
import type { GameId, SneakyMoodGame } from "../domain/castle.ts"
export const StorageKeys = {
  preferences: "preferences",
  gallery: "gallery",
  customPictures: "custom-pictures",
  artVersions: "art-versions",
  pictureOfTheDay: "picture-of-the-day",
  paint: (pictureId: PictureId) => `paint:${pictureId}`,
  ink: (pictureId: PictureId) => `ink:${pictureId}`,
  stickers: (pictureId: PictureId) => `stickers:${pictureId}`,
  coloringBooks: "coloring-books",
  myStickers: "my-stickers",
  progress: (game: GameId) => `progress:${game}`,
  sneakyMoodAgeBand: (game: SneakyMoodGame) => `age-band:${game}`
} as const
