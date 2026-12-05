import { AppConfig } from "../config.ts"

export const historyLimit = (limit: number, frameBytes: number): number =>
  Math.max(AppConfig.undoMinimum, Math.min(limit, Math.floor(AppConfig.undoMemoryBytes / Math.max(1, frameBytes))))

export class History<T> {
  readonly #items: Array<T> = []
  readonly #limit: number

  constructor(limit: number) {
    this.#limit = limit
  }

  push(item: T): void {
    this.#items.push(item)
    if (this.#items.length > this.#limit) {
      this.#items.shift()
    }
  }

  pop(): T | undefined {
    return this.#items.pop()
  }

  clear(): void {
    this.#items.length = 0
  }

  get size(): number {
    return this.#items.length
  }
}
