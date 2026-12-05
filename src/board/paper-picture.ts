import { AppConfig } from "../config.ts"
import { SnipColors, WhitePaper } from "../constants/fold-and-snip.ts"
import { copyMatrices, foldSpec, squareBox } from "../engine/fold-and-snip.ts"
import type { Cut, Fold, Polygon } from "../engine/fold-and-snip.ts"

export interface PaperPicture {
  readonly fold: Fold
  readonly cuts: ReadonlyArray<Cut>
  readonly paper: string
}

const trace = (context: CanvasRenderingContext2D, rings: ReadonlyArray<Polygon>) => {
  context.beginPath()
  for (const ring of rings) {
    ring.forEach((point, index) => (index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y)))
    context.closePath()
  }
}

export const renderPaper = (picture: PaperPicture, size: number, forPrint: boolean): HTMLCanvasElement => {
  const spec = foldSpec(picture.fold)
  const box = squareBox(spec.sheet, AppConfig.foldAndSnip.sheetPadding)
  const scale = size / box.size
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = size
  const piece = document.createElement("canvas")
  piece.width = piece.height = size
  const context = canvas.getContext("2d")
  const layer = piece.getContext("2d")
  if (context === null || layer === null) {
    return canvas
  }
  context.fillStyle = forPrint ? SnipColors.matPrint : SnipColors.mat
  context.fillRect(0, 0, size, size)
  if (!forPrint) {
    context.strokeStyle = SnipColors.matLine
    context.lineWidth = size * 0.003
    for (let at = 0; at <= size; at += size / 20) {
      context.beginPath()
      context.moveTo(at, 0)
      context.lineTo(at, size)
      context.moveTo(0, at)
      context.lineTo(size, at)
      context.stroke()
    }
  }
  const paper = forPrint && picture.paper === WhitePaper ? SnipColors.printWhite : picture.paper
  for (const matrix of copyMatrices(spec)) {
    layer.setTransform(1, 0, 0, 1, 0, 0)
    layer.globalCompositeOperation = "source-over"
    layer.clearRect(0, 0, size, size)
    layer.setTransform(scale, 0, 0, scale, -box.x * scale, -box.y * scale)
    layer.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f)
    trace(layer, [spec.wedge])
    layer.fillStyle = paper
    layer.fill()
    layer.globalCompositeOperation = "destination-out"
    for (const cut of picture.cuts) {
      trace(layer, cut.rings)
      layer.fill("evenodd")
    }
    context.drawImage(piece, 0, 0)
  }
  if (forPrint) {
    context.globalCompositeOperation = "destination-over"
    context.fillStyle = SnipColors.matPrint
    context.fillRect(0, 0, size, size)
  }
  return canvas
}
