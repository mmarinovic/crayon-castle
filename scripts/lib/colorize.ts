const Colorable = /<(path|circle|rect|ellipse|polygon|use)\b([^>]*?)(\/?)>/g
const Protected = /<(clipPath|defs|mask)\b[\s\S]*?<\/\1>/g

const hash = (text: string): number => {
  let total = 7
  for (let index = 0; index < text.length; index++) {
    total = (total * 31 + text.charCodeAt(index)) >>> 0
  }
  return total
}

const isWhite = (attributes: string): boolean => /\bfill="(#fff|#ffffff|white)"/i.test(attributes)

export const colorize = (svg: string, palette: ReadonlyArray<string>, seed: string): string => {
  const kept: Array<string> = []
  const open = svg.replaceAll(Protected, (block) => `\uE000${kept.push(block) - 1}\uE000`)
  let index = hash(seed)
  const colored = open.replaceAll(Colorable, (tag, name: string, attributes: string, close: string) => {
    const hasFill = /\bfill=/.test(attributes)
    if (hasFill && !isWhite(attributes)) {
      return tag
    }
    if (name === "use" && !hasFill) {
      return tag
    }
    const color = palette[index++ % palette.length]
    const rest = attributes.replace(/\s*\bfill="[^"]*"/, "")
    return `<${name}${rest} fill="${color}"${close}>`
  })
  return colored.replaceAll(/\uE000(\d+)\uE000/g, (_, slot: string) => kept[Number(slot)] ?? "")
}
