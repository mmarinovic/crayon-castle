import { Context, Effect, Layer, Schema } from "effect"
import { CanvasContextUnavailable, ImageLoadFailed } from "../domain/errors.ts"
import type { CanvasExportFailed } from "../domain/errors.ts"
import { containBox } from "../engine/coloring-book.ts"
import type { PaperSize, Sheet, SheetItem } from "../engine/coloring-book.ts"
import { canvasToBlob, loadImage } from "../platform/images.ts"

const Position = {
  x: Schema.Number,
  y: Schema.Number,
  width: Schema.Number
}

const SheetItemSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("box"),
    ...Position,
    height: Schema.Number,
    fill: Schema.String,
    stroke: Schema.String,
    strokeWidth: Schema.Number,
    radius: Schema.Number
  }),
  Schema.Struct({ kind: Schema.Literal("image"), ...Position, height: Schema.Number, src: Schema.String }),
  Schema.Struct({
    kind: Schema.Literal("text"),
    ...Position,
    height: Schema.Number,
    size: Schema.Number,
    text: Schema.String,
    font: Schema.Literals(["display", "body"]),
    color: Schema.String
  }),
  Schema.Struct({
    kind: Schema.Literal("rule"),
    ...Position,
    thickness: Schema.Number,
    color: Schema.String
  })
])

export const SheetSchema = Schema.Struct({
  key: Schema.String,
  kind: Schema.Literals(["cover", "belongs", "page"]),
  items: Schema.Array(SheetItemSchema)
})

export const PaperSizeSchema = Schema.Struct({ width: Schema.Number, height: Schema.Number })

const Fonts = {
  display: '"Baloo 2", "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif',
  body: '"Nunito", "Trebuchet MS", system-ui, sans-serif'
} as const

const mm = (value: number) => `${value}mm`

const place = <E extends HTMLElement>(element: E, item: { x: number; y: number; width: number }, height: number) => {
  Object.assign(element.style, {
    position: "absolute",
    left: mm(item.x),
    top: mm(item.y),
    width: mm(item.width),
    height: mm(height)
  })
  return element
}

const itemElement = (item: SheetItem): HTMLElement => {
  switch (item.kind) {
    case "box": {
      const box = place(document.createElement("div"), item, item.height)
      Object.assign(box.style, {
        background: item.fill,
        border: `${mm(item.strokeWidth)} solid ${item.stroke}`,
        borderRadius: mm(item.radius),
        boxSizing: "border-box"
      })
      return box
    }
    case "image": {
      const image = place(document.createElement("img"), item, item.height)
      image.src = item.src
      image.alt = ""
      image.style.objectFit = "contain"
      return image
    }
    case "text": {
      const label = place(document.createElement("div"), item, item.height)
      Object.assign(label.style, {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        whiteSpace: "nowrap",
        overflow: "hidden",
        color: item.color,
        fontFamily: Fonts[item.font],
        fontWeight: "800",
        fontSize: mm(item.size),
        lineHeight: "1"
      })
      label.textContent = item.text
      return label
    }
    case "rule": {
      const rule = place(document.createElement("div"), item, item.thickness)
      rule.style.background = item.color
      return rule
    }
  }
}

const sheetElement = (sheet: Sheet, paper: PaperSize, trim: number, background: string): HTMLElement => {
  const page = document.createElement("section")
  Object.assign(page.style, {
    position: "relative",
    background,
    width: mm(paper.width),
    height: mm(paper.height - trim),
    overflow: "hidden",
    breakAfter: "page",
    pageBreakAfter: "always",
    printColorAdjust: "exact",
    webkitPrintColorAdjust: "exact"
  })
  page.append(...sheet.items.map(itemElement))
  return page
}

const decoded = (image: HTMLImageElement): Effect.Effect<void> =>
  Effect.tryPromise({
    try: () => image.decode(),
    catch: () => new ImageLoadFailed({ source: "print" })
  }).pipe(Effect.catchTag("ImageLoadFailed", () => Effect.void))

const settle = (images: ReadonlyArray<HTMLImageElement>): Effect.Effect<void> =>
  Effect.all([Effect.promise(() => document.fonts.ready), ...images.map(decoded)], {
    concurrency: "unbounded",
    discard: true
  })

const roundedRect = (context: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  context.beginPath()
  context.roundRect(x, y, w, h, r)
}

const drawItem = (context: CanvasRenderingContext2D, item: SheetItem, scale: number) =>
  Effect.gen(function* () {
    switch (item.kind) {
      case "box": {
        const inset = (item.strokeWidth * scale) / 2
        roundedRect(
          context,
          item.x * scale + inset,
          item.y * scale + inset,
          item.width * scale - inset * 2,
          item.height * scale - inset * 2,
          item.radius * scale
        )
        context.fillStyle = item.fill
        context.fill()
        context.lineWidth = item.strokeWidth * scale
        context.strokeStyle = item.stroke
        context.stroke()
        return
      }
      case "image": {
        const image = yield* loadImage(item.src).pipe(Effect.option)
        if (image._tag === "None") {
          return
        }
        const fit = containBox(item, image.value.naturalWidth / Math.max(1, image.value.naturalHeight))
        context.drawImage(image.value, fit.x * scale, fit.y * scale, fit.width * scale, fit.height * scale)
        return
      }
      case "text": {
        const font = `800 ${item.size * scale}px ${Fonts[item.font]}`
        yield* Effect.promise(() => document.fonts.load(font).catch(() => []))
        context.font = font
        context.fillStyle = item.color
        context.textAlign = "center"
        context.textBaseline = "middle"
        context.fillText(
          item.text,
          (item.x + item.width / 2) * scale,
          (item.y + item.height / 2) * scale,
          item.width * scale
        )
        return
      }
      case "rule": {
        context.fillStyle = item.color
        context.fillRect(item.x * scale, item.y * scale, item.width * scale, item.thickness * scale)
        return
      }
    }
  })

export class ColoringBookPrinter extends Context.Service<
  ColoringBookPrinter,
  {
    print(sheets: ReadonlyArray<Sheet>, paper: PaperSize, trim: number, background: string): Effect.Effect<void>
    render(
      sheet: Sheet,
      paper: PaperSize,
      dpi: number,
      background: string
    ): Effect.Effect<Blob, CanvasContextUnavailable | CanvasExportFailed>
  }
>()("coloring-book/ColoringBookPrinter") {
  static readonly layerBrowser = Layer.succeed(
    ColoringBookPrinter,
    ColoringBookPrinter.of({
      print: (sheets, paper, trim, background) =>
        Effect.suspend(() => {
          const pageStyle = document.createElement("style")
          pageStyle.textContent = `@page { size: ${mm(paper.width)} ${mm(paper.height)}; margin: 0; }`
          const book = document.createElement("div")
          book.className = "hidden print:block"
          book.append(...sheets.map((sheet) => sheetElement(sheet, paper, trim, background)))
          document.head.append(pageStyle)
          document.body.append(book)
          const cleanUp = () => {
            book.remove()
            pageStyle.remove()
          }
          addEventListener("afterprint", cleanUp, { once: true })
          return settle([...book.querySelectorAll("img")]).pipe(
            Effect.andThen(Effect.sync(() => print())),
            Effect.onInterrupt(() =>
              Effect.sync(() => {
                removeEventListener("afterprint", cleanUp)
                cleanUp()
              })
            )
          )
        }),
      render: (sheet, paper, dpi, background) =>
        Effect.gen(function* () {
          const scale = dpi / 25.4
          const canvas = document.createElement("canvas")
          canvas.width = Math.round(paper.width * scale)
          canvas.height = Math.round(paper.height * scale)
          const context = canvas.getContext("2d")
          if (!context) {
            return yield* new CanvasContextUnavailable()
          }
          context.fillStyle = background
          context.fillRect(0, 0, canvas.width, canvas.height)
          for (const item of sheet.items) {
            yield* drawItem(context, item, scale)
          }
          return yield* canvasToBlob(canvas, "image/png")
        })
    })
  )
}
