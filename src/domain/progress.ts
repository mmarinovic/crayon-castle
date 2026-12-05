import { Schema, SchemaTransformation } from "effect"

export const ProgressMark = Schema.TaggedUnion({
  Level: { level: Schema.Number },
  Item: { id: Schema.String }
})
export type ProgressMark = typeof ProgressMark.Type

const LevelPattern = /^level-(\d+)$/

const levelOf = (stored: string): number | null => {
  const digits = LevelPattern.exec(stored)?.[1]
  return digits === undefined ? null : Number(digits)
}

export const StoredProgressMark = Schema.String.pipe(
  Schema.decodeTo(
    ProgressMark,
    SchemaTransformation.transform({
      decode: (stored): typeof ProgressMark.Encoded => {
        const level = levelOf(stored)
        return level === null ? { _tag: "Item", id: stored } : { _tag: "Level", level }
      },
      encode: (mark) => (mark._tag === "Level" ? `level-${mark.level}` : mark.id)
    })
  )
)

export const StoredProgress = Schema.Array(StoredProgressMark)

export const GameProgressMarks = Schema.Array(ProgressMark)

export const levelMark = (level: number): ProgressMark => ProgressMark.cases.Level.make({ level })

export const itemMark = (id: string): ProgressMark => ProgressMark.cases.Item.make({ id })

export const isItemDone = (marks: ReadonlyArray<ProgressMark>, id: string): boolean =>
  marks.some((mark) => mark._tag === "Item" && mark.id === id)

export const doneItems = (marks: ReadonlyArray<ProgressMark>): ReadonlyArray<string> =>
  marks.flatMap((mark) => (mark._tag === "Item" ? [mark.id] : []))
