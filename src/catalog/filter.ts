import type { Picture } from "../domain/picture.ts"
import type { ThemeFilter } from "../domain/preferences.ts"

export const matchesTheme = (
  picture: Picture,
  theme: ThemeFilter,
  isStarted: (pictureId: string) => boolean
): boolean => {
  switch (theme) {
    case "all":
      return true
    case "mine":
      return isStarted(picture.id)
    default:
      return picture.theme === theme
  }
}

export const filterPictures = (
  pictures: ReadonlyArray<Picture>,
  theme: ThemeFilter,
  isStarted: (pictureId: string) => boolean = () => false
): ReadonlyArray<Picture> => pictures.filter((picture) => matchesTheme(picture, theme, isStarted))

export const countPictures = (
  pictures: ReadonlyArray<Picture>,
  theme: ThemeFilter,
  isStarted: (pictureId: string) => boolean = () => false
): number => filterPictures(pictures, theme, isStarted).length
