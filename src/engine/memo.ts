interface Remembered<Args, Result> {
  readonly args: Args
  readonly result: Result
}

const sameArgs = (one: ReadonlyArray<unknown>, other: ReadonlyArray<unknown>): boolean =>
  one.length === other.length && one.every((value, index) => Object.is(value, other[index]))

export const memoRecent = <Args extends ReadonlyArray<unknown>, Result>(
  size: number,
  compute: (...args: Args) => Result
): ((...args: Args) => Result) => {
  let recent: ReadonlyArray<Remembered<Args, Result>> = []
  return (...args: Args): Result => {
    const hit = recent.find((entry) => sameArgs(entry.args, args))
    if (hit !== undefined) {
      recent = [hit, ...recent.filter((entry) => entry !== hit)]
      return hit.result
    }
    const result = compute(...args)
    recent = [{ args, result }, ...recent].slice(0, size)
    return result
  }
}

export const memoLast = <Args extends ReadonlyArray<unknown>, Result>(
  compute: (...args: Args) => Result
): ((...args: Args) => Result) => memoRecent(1, compute)
