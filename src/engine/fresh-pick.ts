export const notRecent = <A>(items: ReadonlyArray<A>, recent: ReadonlyArray<A>, depth: number): ReadonlyArray<A> => {
  for (let span = Math.min(depth, recent.length); span > 0; span--) {
    const avoid = new Set(recent.slice(-span))
    const fresh = items.filter((item) => !avoid.has(item))
    if (fresh.length > 0) {
      return fresh
    }
  }
  return items
}
