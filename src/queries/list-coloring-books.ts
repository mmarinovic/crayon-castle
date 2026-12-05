import { Query } from "@effect/ui"
import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import { ColoringBooks, ColoringBooksTag, ColoringBookStore } from "../services/coloring-book-store.ts"

export class ListColoringBooks extends Query.Service<ListColoringBooks>()("coloring-book/ListColoringBooks", {
  staleTime: AppConfig.queryStaleTimeMs,
  success: ColoringBooks,
  tags: [ColoringBooksTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const books = yield* ColoringBookStore
      return () => books.list
    })
  )
}
