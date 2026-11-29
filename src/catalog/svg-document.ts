const ViewBoxSize = 400
const LineWidth = 3.2

export const toSvgDocument = (inner: string, size: number): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ViewBoxSize} ${ViewBoxSize}" width="${size}" height="${size}">` +
  `<rect width="${ViewBoxSize}" height="${ViewBoxSize}" fill="#fff"/>` +
  `<g fill="#fff" stroke="#000" stroke-width="${LineWidth}" stroke-linejoin="round" stroke-linecap="round">${inner}</g></svg>`

const GuideInk = "#B8BFE0"

const guideShapes = (guide: string): string =>
  guide
    .replaceAll(/\sfill\s*=\s*["'](#000|#000000|black)["']/gi, ` fill="${GuideInk}"`)
    .replaceAll(/\sfill\s*=\s*["'](?!#B8BFE0)[^"']*["']/gi, "")

export const toGuideDocument = (guide: string, size: number): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ViewBoxSize} ${ViewBoxSize}" width="${size}" height="${size}">` +
  `<g fill="none" stroke="#8E97C4" stroke-width="3.6" stroke-dasharray="0.5 8.5" stroke-linecap="round" stroke-linejoin="round">${guideShapes(guide)}</g></svg>`

export const toSvgDataUrl = (inner: string, size: number): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(toSvgDocument(inner, size))}`
