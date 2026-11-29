import { Context, Effect, Layer, Option, Ref } from "effect"
import type { Scope } from "effect"
import { AppConfig } from "../config.ts"
import type { Artwork } from "../domain/artwork.ts"
import type { BoardChange, Point, ToolSettings } from "../domain/coloring.ts"
import { BoardNotReady } from "../domain/errors.ts"
import type { ImageLoadFailed, UnknownPicture } from "../domain/errors.ts"
import { ColoringBoard } from "../board/coloring-board.ts"
import { loadImage } from "../platform/images.ts"
import { renderLineArt } from "../board/line-art.ts"
import { Stickers } from "../constants/stickers.ts"
import { ArtworkStore } from "./artwork-store.ts"
import { PictureCatalog } from "./picture-catalog.ts"

export const resolutionFor = (host: HTMLElement): number => {
  const shown = Math.max(host.clientWidth, host.clientHeight) * (globalThis.devicePixelRatio || 1)
  return Math.round(Math.min(AppConfig.canvasMaxSize, Math.max(AppConfig.canvasSize, shown)))
}

export interface AttachOptions {
  readonly host: HTMLElement
  readonly pictureId: string
  readonly settings: ToolSettings
  readonly zoomOutLabel: string
  readonly onChange: (change: BoardChange, at: Point) => void
}

const savedImage = (source: string | null) =>
  source === null ? Effect.succeed(null) : loadImage(source).pipe(Effect.orElseSucceed(() => null))

export class Boards extends Context.Service<
  Boards,
  {
    attach(options: AttachOptions): Effect.Effect<void, ImageLoadFailed | UnknownPicture, Scope.Scope>
    configure(settings: ToolSettings): Effect.Effect<void>
    readonly undo: Effect.Effect<void>
    readonly clear: Effect.Effect<void>
    readonly artwork: Effect.Effect<Artwork, BoardNotReady>
    readonly compose: Effect.Effect<HTMLCanvasElement, BoardNotReady>
  }
>()("studio/Boards") {
  static readonly layer = Layer.effect(
    Boards,
    Effect.gen(function* () {
      const artworkStore = yield* ArtworkStore
      const catalog = yield* PictureCatalog
      const current = yield* Ref.make(Option.none<ColoringBoard>())

      const stickerImages = yield* Effect.cached(
        Effect.forEach(
          Stickers,
          (sticker) => loadImage(sticker.url).pipe(Effect.map((image) => [sticker.id, image] as const)),
          { concurrency: "unbounded" }
        ).pipe(Effect.map((entries) => new Map(entries)))
      )

      const withBoard = <A>(use: (board: ColoringBoard) => A): Effect.Effect<A, BoardNotReady> =>
        Ref.get(current).pipe(
          Effect.flatMap(
            Option.match({
              onNone: () => Effect.fail(new BoardNotReady()),
              onSome: (board) => Effect.sync(() => use(board))
            })
          )
        )

      const attach = (options: AttachOptions) =>
        Effect.gen(function* () {
          const picture = yield* catalog.get(options.pictureId)
          const stickers = yield* stickerImages
          const size = resolutionFor(options.host)
          const board = yield* Effect.acquireRelease(
            Effect.sync(
              () =>
                new ColoringBoard({
                  host: options.host,
                  size,
                  artUrl: picture.art,
                  guideUrl: picture.guide,
                  settings: options.settings,
                  stickers,
                  zoomOutLabel: options.zoomOutLabel,
                  onChange: options.onChange
                })
            ),
            (board) =>
              Ref.getAndSet(current, Option.none()).pipe(
                Effect.flatMap((attached) =>
                  Option.isSome(attached)
                    ? artworkStore.save(picture.id, board.artwork()).pipe(Effect.ignore)
                    : Effect.void
                ),
                Effect.andThen(Effect.sync(() => board.destroy()))
              )
          )
          const [lineArt, saved] = yield* Effect.all([renderLineArt(picture, size), artworkStore.load(picture.id)], {
            concurrency: "unbounded"
          })
          const [paint, ink, stickerLayer] = yield* Effect.all([
            savedImage(saved.paint),
            savedImage(saved.ink),
            savedImage(saved.stickers)
          ])
          board.showLineArt(lineArt)
          board.restore({ paint, ink, stickers: stickerLayer })
          yield* Ref.set(current, Option.some(board))
        })

      return Boards.of({
        attach,
        configure: (settings) => withBoard((board) => board.configure(settings)).pipe(Effect.ignore),
        undo: withBoard((board) => board.undo()).pipe(Effect.ignore),
        clear: withBoard((board) => board.clear()).pipe(Effect.ignore),
        artwork: withBoard((board) => board.artwork()),
        compose: withBoard((board) => board.compose(board.size))
      })
    })
  )
}
