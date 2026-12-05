import { AppConfig } from "../../config.ts"
import { BookLineColor, BookPaperColor, CoverThemes } from "../../constants/coloring-book.ts"
import type { GalleryItem } from "../../domain/gallery.ts"
import type { Picture } from "../../domain/picture.ts"
import { buildSheets, coverPageFor, coverTitle, pageKey, parsePageKey } from "../../engine/coloring-book.ts"
import type { PaperSize, Sheet } from "../../engine/coloring-book.ts"
import { findPicture, Pictures } from "../../catalog/pictures.ts"
import { PackCovers } from "../../catalog/packs.ts"
import { Categories } from "../../generated/catalog.ts"
import { packName, pictureName } from "../../i18n/content.ts"
import { fill } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import type { ColoringBook } from "../../services/coloring-book-store.ts"
import type { PageKey } from "../../domain/ids.ts"

export interface BookPicture {
  readonly key: PageKey
  readonly image: string
  readonly name: string
}

export interface Shelf {
  readonly id: string
  readonly label: string
  readonly image: string | null
  readonly icon: "gallery" | "heart" | null
}

export interface Sources {
  readonly custom: ReadonlyArray<Picture>
  readonly gallery: ReadonlyArray<GalleryItem>
}

const GalleryShelf = "gallery"
const CustomShelf = "custom"

const fromPicture = (picture: Picture, text: Text): BookPicture => ({
  key: pageKey({ source: "picture", id: picture.id }),
  image: picture.art,
  name: pictureName(picture, text.language)
})

const fromGallery = (item: GalleryItem): BookPicture => ({
  key: pageKey({ source: "gallery", id: item.id }),
  image: item.image,
  name: item.name
})

const resolvePage = (key: PageKey, sources: Sources, text: Text): BookPicture | null => {
  const ref = parsePageKey(key)
  if (ref === null) {
    return null
  }
  if (ref.source === "gallery") {
    const item = sources.gallery.find((candidate) => candidate.id === ref.id)
    return item ? fromGallery(item) : null
  }
  const picture = findPicture(ref.id) ?? sources.custom.find((candidate) => candidate.id === ref.id)
  return picture ? fromPicture(picture, text) : null
}

export const resolvePages = (pages: ReadonlyArray<PageKey>, sources: Sources, text: Text): ReadonlyArray<BookPicture> =>
  pages.flatMap((key) => resolvePage(key, sources, text) ?? [])

export const shelvesFor = (sources: Sources, text: Text): ReadonlyArray<Shelf> => [
  ...(sources.gallery.length > 0
    ? [
        {
          id: GalleryShelf,
          label: text.strings.games["coloring-book"].finishedPictures,
          image: sources.gallery[0]?.image ?? null,
          icon: "gallery" as const
        }
      ]
    : []),
  ...(sources.custom.length > 0
    ? [
        {
          id: CustomShelf,
          label: text.strings.ui.myPictures,
          image: sources.custom[0]?.art ?? null,
          icon: "heart" as const
        }
      ]
    : []),
  ...Categories.map((category) => {
    const cover = PackCovers[category.id]
    return {
      id: category.id,
      label: packName(category, text.language),
      image: (cover === undefined ? undefined : findPicture(cover)?.art) ?? null,
      icon: null
    }
  })
]

export const shelfPictures = (shelf: string, sources: Sources, text: Text): ReadonlyArray<BookPicture> =>
  shelf === GalleryShelf
    ? sources.gallery.map(fromGallery)
    : shelf === CustomShelf
      ? sources.custom.map((picture) => fromPicture(picture, text))
      : Pictures.filter((picture) => picture.theme === shelf).map((picture) => fromPicture(picture, text))

const themeOf = (id: string) => CoverThemes.find((theme) => theme.id === id) ?? CoverThemes[0]

export const paperOf = (book: ColoringBook): PaperSize => AppConfig.coloringBook.papers[book.paper]

const bookLayout = {
  margin: AppConfig.coloringBook.margin,
  charWidth: AppConfig.coloringBook.charWidth,
  minTextSize: AppConfig.coloringBook.minTextSize
}

export const titleOf = (book: ColoringBook, text: Text): string => {
  const strings = text.strings.games["coloring-book"]
  return coverTitle(book.title, book.childName, { plain: strings.titlePlain, named: strings.titleNamed })
}

export const bookSheets = (book: ColoringBook, sources: Sources, text: Text): ReadonlyArray<Sheet> => {
  const strings = text.strings.games["coloring-book"]
  const pages = resolvePages(book.pages, sources, text)
  const coverKey = coverPageFor(
    pages.map((page) => page.key),
    book.cover
  )
  const name = book.childName.trim()
  return buildSheets(
    {
      paper: paperOf(book),
      title: titleOf(book, text),
      byline: name.length === 0 ? "" : fill(strings.byline, { name }),
      cover: pages.find((page) => page.key === coverKey)?.image ?? null,
      colors: { ...themeOf(book.theme), paper: BookPaperColor, line: BookLineColor },
      belongsTo: book.belongsTo ? { label: strings.belongsLabel, name } : null,
      pages: pages.map((page) => ({ key: page.key, image: page.image }))
    },
    bookLayout
  )
}

export const emptyBook = (): ColoringBook => ({
  id: "",
  title: "",
  childName: "",
  cover: null,
  theme: CoverThemes[0].id,
  paper: "a4",
  belongsTo: true,
  pages: [],
  updatedAt: 0
})
