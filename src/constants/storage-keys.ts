export const StorageKeys = {
  preferences: "preferences",
  gallery: "gallery",
  customPictures: "custom-pictures",
  artVersions: "art-versions",
  pictureOfTheDay: "picture-of-the-day",
  paint: (pictureId: string) => `paint:${pictureId}`,
  ink: (pictureId: string) => `ink:${pictureId}`,
  stickers: (pictureId: string) => `stickers:${pictureId}`
} as const
