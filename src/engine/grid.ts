export const NeighbourCount = 4

export const neighbourAt = (index: number, size: number, side: number): number => {
  switch (side) {
    case 0:
      return index % size === 0 ? -1 : index - 1
    case 1:
      return index % size === size - 1 ? -1 : index + 1
    case 2:
      return index < size ? -1 : index - size
    default:
      return index >= size * size - size ? -1 : index + size
  }
}
