import { fill, plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { dropGoal, dropStart } from "../../../engine/paint-drops.ts"
import type { DropPaint, DropRound } from "../../../engine/paint-drops.ts"
import type { PaintDropsModel } from "../paint-drops-message.ts"

export const colorName = (text: Text, paint: DropPaint): string => text.strings.games["paint-drops"].colors[paint]

const countedColor = (text: Text, paint: DropPaint, count: number): string =>
  plural(text, text.strings.games["paint-drops"].paints[paint], count)

const countedColorTo = (text: Text, paint: DropPaint, count: number): string =>
  plural(text, text.strings.games["paint-drops"].paintsTo[paint], count)

export const promptOf = (text: Text, round: DropRound, covered: boolean): string => {
  const strings = text.strings.games["paint-drops"]
  switch (round.kind) {
    case "fill":
      return plural(text, strings.fill, round.target, { color: countedColorTo(text, round.paint, round.target) })
    case "partner":
      return plural(text, strings.partner, round.have, {
        color: countedColorTo(text, round.paint, round.have),
        other: strings.colorsPlural[round.other],
        whole: round.whole
      })
    case "snapshot":
      return covered ? strings.snapshotChoose : strings.snapshot
    case "compare":
      return round.ask === "more" ? strings.compareMore : strings.compareFewer
    case "add":
      return fill(strings.add, {
        first: round.first,
        second: round.second,
        color: countedColor(text, round.paint, round.first),
        other: countedColor(text, round.other, round.second)
      })
    case "takeAway":
      return fill(strings.takeAway, { start: round.start, remove: round.remove })
  }
}

const praiseOf = (text: Text, round: DropRound): string => {
  const strings = text.strings.games["paint-drops"]
  switch (round.kind) {
    case "fill":
      return plural(text, strings.goodFill, round.target)
    case "partner":
      return fill(strings.goodPartner, { have: round.have, added: round.whole - round.have, whole: round.whole })
    case "snapshot":
      return plural(text, strings.goodSnapshot, round.count)
    case "compare": {
      const big = Math.max(round.left, round.right)
      const small = Math.min(round.left, round.right)
      return round.ask === "more" ? fill(strings.goodMore, { big, small }) : fill(strings.goodFewer, { big, small })
    }
    case "add":
      return fill(strings.goodAdd, { first: round.first, second: round.second, sum: round.first + round.second })
    case "takeAway":
      return fill(strings.goodTakeAway, {
        start: round.start,
        remove: round.remove,
        left: round.start - round.remove
      })
  }
}

export const feedbackText = (text: Text, model: PaintDropsModel, round: DropRound): string => {
  const strings = text.strings.games["paint-drops"]
  const have = dropStart(round) + model.dropped
  const need = dropGoal(round)
  switch (model.feedback) {
    case "few":
      return fill(strings.few, { have, need })
    case "many":
      return fill(strings.many, { have, need })
    case "wrong":
      return `${strings.countTogether} ${promptOf(text, round, model.covered)}`
    case "good":
      return praiseOf(text, round)
    case "none":
      return ""
  }
}
