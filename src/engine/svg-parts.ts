export type SvgTag =
  "g" | "defs" | "pattern" | "linearGradient" | "stop" | "path" | "circle" | "ellipse" | "rect" | "polygon"

export interface SvgPart {
  readonly tag: SvgTag
  readonly attrs: Readonly<Record<string, string>>
  readonly children: ReadonlyArray<SvgPart>
}

export const svgPart = (
  tag: SvgTag,
  attrs: Readonly<Record<string, string>>,
  ...children: ReadonlyArray<SvgPart>
): SvgPart => ({
  tag,
  attrs,
  children
})

const escape = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;")

export const partSvg = (part: SvgPart): string => {
  const attrs = Object.entries(part.attrs)
    .map(([name, value]) => ` ${name}="${escape(value)}"`)
    .join("")
  return part.children.length === 0
    ? `<${part.tag}${attrs}/>`
    : `<${part.tag}${attrs}>${part.children.map(partSvg).join("")}</${part.tag}>`
}

export const svgDocument = (viewBox: string, size: number, parts: ReadonlyArray<SvgPart>): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${size}" height="${size}">${parts.map(partSvg).join("")}</svg>`
