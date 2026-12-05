import { Query } from "@effect/ui"
import { Context, Effect, Layer, Option, Schema } from "effect"
import { AppConfig } from "../config.ts"
import { StorageKeys } from "../constants/storage-keys.ts"
import type { StorageError } from "../domain/errors.ts"
import { KeyValueStore } from "./key-value-store.ts"
import { PageKey } from "../domain/ids.ts"

export const BookPaper = Schema.Literals(["a4", "letter"])
export type BookPaper = typeof BookPaper.Type

export const ColoringBook = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  childName: Schema.String,
  cover: Schema.NullOr(PageKey),
  theme: Schema.String,
  paper: BookPaper,
  belongsTo: Schema.Boolean,
  pages: Schema.Array(PageKey),
  updatedAt: Schema.Number
})
export type ColoringBook = typeof ColoringBook.Type

export const ColoringBooks = Schema.Array(ColoringBook)

export const ColoringBooksTag = Query.Tag("coloring-books")

const BooksJson = Schema.fromJsonString(ColoringBooks)
const decodeBooks = Schema.decodeUnknownOption(BooksJson)
const encodeBooks = Schema.encodeSync(BooksJson)

export class ColoringBookStore extends Context.Service<
  ColoringBookStore,
  {
    readonly list: Effect.Effect<ReadonlyArray<ColoringBook>>
    save(book: ColoringBook): Effect.Effect<void, StorageError>
    remove(id: string): Effect.Effect<void, StorageError>
  }
>()("coloring-book/ColoringBookStore") {
  static readonly layer = Layer.effect(
    ColoringBookStore,
    Effect.gen(function* () {
      const store = yield* KeyValueStore

      const list = store.get(StorageKeys.coloringBooks).pipe(
        Effect.map((raw) =>
          raw.pipe(
            Option.flatMap(decodeBooks),
            Option.getOrElse((): ReadonlyArray<ColoringBook> => [])
          )
        )
      )

      const write = (books: ReadonlyArray<ColoringBook>) => store.set(StorageKeys.coloringBooks, encodeBooks(books))

      const save = (book: ColoringBook) =>
        list.pipe(
          Effect.flatMap((books) =>
            write([book, ...books.filter((item) => item.id !== book.id)].slice(0, AppConfig.coloringBook.maxBooks))
          )
        )

      const remove = (id: string) => list.pipe(Effect.flatMap((books) => write(books.filter((item) => item.id !== id))))

      return ColoringBookStore.of({ list, save, remove })
    })
  )
}
