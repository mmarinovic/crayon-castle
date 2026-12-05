import { GalleryItemId, PageKey, PictureId } from "../domain/ids.ts"
export type PageRef =
  { readonly source: "picture"; readonly id: PictureId } | { readonly source: "gallery"; readonly id: GalleryItemId }

export interface PaperSize {
  readonly width: number
  readonly height: number
}

export interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

interface CoverColors {
  readonly background: string
  readonly panel: string
  readonly title: string
  readonly ink: string
  readonly paper: string
  readonly line: string
}

export type SheetItem =
  | {
      readonly kind: "box"
      readonly x: number
      readonly y: number
      readonly width: number
      readonly height: number
      readonly fill: string
      readonly stroke: string
      readonly strokeWidth: number
      readonly radius: number
    }
  | {
      readonly kind: "image"
      readonly x: number
      readonly y: number
      readonly width: number
      readonly height: number
      readonly src: string
    }
  | {
      readonly kind: "text"
      readonly x: number
      readonly y: number
      readonly width: number
      readonly height: number
      readonly size: number
      readonly text: string
      readonly font: "display" | "body"
      readonly color: string
    }
  | {
      readonly kind: "rule"
      readonly x: number
      readonly y: number
      readonly width: number
      readonly thickness: number
      readonly color: string
    }

type SheetKind = "cover" | "belongs" | "page"

export interface Sheet {
  readonly key: string
  readonly kind: SheetKind
  readonly items: ReadonlyArray<SheetItem>
}

export interface BookLayout {
  readonly margin: number
  readonly charWidth: number
  readonly minTextSize: number
}

export interface BookContent {
  readonly paper: PaperSize
  readonly title: string
  readonly byline: string
  readonly cover: string | null
  readonly colors: CoverColors
  readonly belongsTo: { readonly label: string; readonly name: string } | null
  readonly pages: ReadonlyArray<{ readonly key: string; readonly image: string }>
}

export const pageKey = (page: PageRef): PageKey => PageKey.make(`${page.source}:${page.id}`)

export const parsePageKey = (key: string): PageRef | null => {
  const split = key.indexOf(":")
  if (split <= 0) {
    return null
  }
  const source = key.slice(0, split)
  const id = key.slice(split + 1)
  if (id.length === 0) {
    return null
  }
  return source === "picture"
    ? { source, id: PictureId.make(id) }
    : source === "gallery"
      ? { source, id: GalleryItemId.make(id) }
      : null
}

export const togglePage = <Key extends string>(pages: ReadonlyArray<Key>, key: Key, max: number): ReadonlyArray<Key> =>
  pages.includes(key) ? pages.filter((page) => page !== key) : pages.length >= max ? pages : [...pages, key]

export const movePage = <Key extends string>(
  pages: ReadonlyArray<Key>,
  index: number,
  offset: number
): ReadonlyArray<Key> => {
  const target = index + offset
  if (index < 0 || index >= pages.length || target < 0 || target >= pages.length || offset === 0) {
    return pages
  }
  const next = [...pages]
  const [moved] = next.splice(index, 1)
  if (moved === undefined) {
    return pages
  }
  next.splice(target, 0, moved)
  return next
}

export const removePageAt = <Key extends string>(pages: ReadonlyArray<Key>, index: number): ReadonlyArray<Key> =>
  pages.filter((_, at) => at !== index)

export const coverPageFor = <Key extends string>(pages: ReadonlyArray<Key>, cover: Key | null): Key | null =>
  cover !== null && pages.includes(cover) ? cover : (pages[0] ?? null)

export const isBookReady = (pages: ReadonlyArray<string>, min: number): boolean => pages.length >= min

export const sheetCount = (pages: number, belongsTo: boolean): number => 1 + (belongsTo ? 1 : 0) + pages

let segmenter: Intl.Segmenter | null = null

const graphemes = (text: string): ReadonlyArray<string> => {
  segmenter ??= new Intl.Segmenter()
  return Array.from(segmenter.segment(text), (part) => part.segment)
}

export const clampText = (text: string, max: number): string => graphemes(text).slice(0, max).join("")

export interface TitleTemplates {
  readonly plain: string
  readonly named: string
}

export const defaultTitle = (name: string, templates: TitleTemplates): string => {
  const trimmed = name.trim()
  return trimmed.length === 0 ? templates.plain : templates.named.replaceAll("{name}", trimmed)
}

export const coverTitle = (title: string, name: string, templates: TitleTemplates): string =>
  title.trim().length > 0 ? title.trim() : defaultTitle(name, templates)

export const containBox = (box: Box, aspect: number): Box => {
  const safeAspect = aspect > 0 && Number.isFinite(aspect) ? aspect : 1
  const width = Math.min(box.width, box.height * safeAspect)
  const height = width / safeAspect
  return { x: box.x + (box.width - width) / 2, y: box.y + (box.height - height) / 2, width, height }
}

export const fitTextSize = (text: string, width: number, size: number, layout: BookLayout): number => {
  const length = Math.max(1, graphemes(text).length)
  return Math.max(layout.minTextSize, Math.min(size, width / (length * layout.charWidth)))
}

export interface Pixels {
  readonly width: number
  readonly height: number
}

export const sheetPixels = (paper: PaperSize, dpi: number): Pixels => ({
  width: Math.round((paper.width / 25.4) * dpi),
  height: Math.round((paper.height / 25.4) * dpi)
})

const text = (
  value: string,
  box: Box,
  size: number,
  font: "display" | "body",
  color: string,
  layout: BookLayout
): SheetItem => ({
  kind: "text",
  ...box,
  size: fitTextSize(value, box.width, size, layout),
  text: value,
  font,
  color
})

export const pictureArea = (paper: PaperSize, layout: BookLayout): Box => {
  const footer = layout.margin * 0.8
  return containBox(
    {
      x: layout.margin,
      y: layout.margin,
      width: paper.width - layout.margin * 2,
      height: paper.height - layout.margin * 2 - footer
    },
    1
  )
}

const coverSheet = (content: BookContent, layout: BookLayout): Sheet => {
  const { paper, colors } = content
  const m = layout.margin
  const inner = { x: m, y: m, width: paper.width - m * 2, height: paper.height - m * 2 }
  const pad = m * 0.8
  const titleBox = { x: inner.x + pad, y: inner.y + pad, width: inner.width - pad * 2, height: inner.height * 0.16 }
  const bylineBox = {
    x: inner.x + pad,
    y: inner.y + inner.height - pad - inner.height * 0.08,
    width: inner.width - pad * 2,
    height: inner.height * 0.08
  }
  const frameTop = titleBox.y + titleBox.height + pad * 0.5
  const frameBottom = bylineBox.y - pad * 0.5
  const frame = containBox(
    { x: inner.x + pad, y: frameTop, width: inner.width - pad * 2, height: frameBottom - frameTop },
    1
  )
  const art = { x: frame.x + pad * 0.5, y: frame.y + pad * 0.5, width: frame.width - pad, height: frame.height - pad }
  const items: ReadonlyArray<SheetItem> = [
    { kind: "box", ...inner, fill: colors.background, stroke: colors.ink, strokeWidth: 1.6, radius: 8 },
    text(content.title, titleBox, titleBox.height * 0.55, "display", colors.title, layout),
    { kind: "box", ...frame, fill: colors.panel, stroke: colors.ink, strokeWidth: 1.2, radius: 6 },
    ...(content.cover === null ? [] : [{ kind: "image" as const, ...art, src: content.cover }]),
    ...(content.byline.length === 0
      ? []
      : [text(content.byline, bylineBox, bylineBox.height * 0.6, "display", colors.title, layout)])
  ]
  return { key: "cover", kind: "cover", items }
}

const belongsSheet = (content: BookContent, belongs: { label: string; name: string }, layout: BookLayout): Sheet => {
  const { paper, colors } = content
  const m = layout.margin
  const inner = { x: m, y: m, width: paper.width - m * 2, height: paper.height - m * 2 }
  const lineWidth = inner.width * 0.7
  const labelBox = { x: inner.x + m, y: paper.height * 0.34, width: inner.width - m * 2, height: paper.height * 0.1 }
  const lineY = paper.height * 0.56
  const nameBox = {
    x: (paper.width - lineWidth) / 2,
    y: lineY - paper.height * 0.09,
    width: lineWidth,
    height: paper.height * 0.08
  }
  return {
    key: "belongs",
    kind: "belongs",
    items: [
      { kind: "box", ...inner, fill: colors.paper, stroke: colors.background, strokeWidth: 3, radius: 8 },
      text(belongs.label, labelBox, labelBox.height * 0.6, "display", colors.line, layout),
      ...(belongs.name.length === 0
        ? []
        : [text(belongs.name, nameBox, nameBox.height * 0.7, "display", colors.line, layout)]),
      { kind: "rule", x: (paper.width - lineWidth) / 2, y: lineY, width: lineWidth, thickness: 0.8, color: colors.line }
    ]
  }
}

const pageSheet = (
  content: BookContent,
  page: { readonly key: string; readonly image: string },
  number: number,
  layout: BookLayout
): Sheet => {
  const area = pictureArea(content.paper, layout)
  const footer = {
    x: layout.margin,
    y: area.y + area.height + layout.margin * 0.2,
    width: content.paper.width - layout.margin * 2,
    height: layout.margin * 0.5
  }
  return {
    key: `page-${number}-${page.key}`,
    kind: "page",
    items: [
      { kind: "image", ...area, src: page.image },
      text(String(number), footer, footer.height * 0.7, "body", content.colors.line, layout)
    ]
  }
}

export const buildSheets = (content: BookContent, layout: BookLayout): ReadonlyArray<Sheet> => [
  coverSheet(content, layout),
  ...(content.belongsTo === null ? [] : [belongsSheet(content, content.belongsTo, layout)]),
  ...content.pages.map((page, index) => pageSheet(content, page, index + 1, layout))
]
