export interface IndexedDragIds {
  readonly id: (index: number) => string
  readonly parse: (id: string | null) => number | null
}

export const indexedDragIds = (prefix: string): IndexedDragIds => {
  const start = `${prefix}-`
  return {
    id: (index) => `${start}${index}`,
    parse: (id) => {
      if (id === null || !id.startsWith(start)) {
        return null
      }
      const index = Number(id.slice(start.length))
      return Number.isInteger(index) ? index : null
    }
  }
}
