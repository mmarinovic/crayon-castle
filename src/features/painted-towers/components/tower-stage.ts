import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import { FinishCard } from "../../../components/game-kit/finish-card.ts"
import { PanelButton } from "../../../components/game-kit/brain-kit.ts"
import { BlockColors, ViewTones } from "../../../constants/painted-towers.ts"
import { Blocks, frontView, sameView, turnBy, viewMismatches, viewOf } from "../../../engine/painted-towers.ts"
import type { Block, Structure, TowerPuzzle, ViewName } from "../../../engine/painted-towers.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { PaintedTowersMessage, blockName, builtOf, config, strings } from "../painted-towers-message.ts"
import type { PaintedTowersModel } from "../painted-towers-message.ts"
import { CubeNet } from "./cube-net.ts"
import { Postcard } from "./postcard.ts"
import { Turntable } from "./turntable.ts"

const CardsClass = {
  single:
    "flex flex-col justify-center gap-4 flex-none [--card-cell:clamp(30px,7vh,110px)] tall:flex-row tall:gap-3 tall:[--card-cell:clamp(26px,8vw,44px)]",
  several:
    "flex flex-col justify-center gap-4 flex-none [--card-cell:clamp(22px,6vh,86px)] tall:flex-row tall:gap-3 tall:[--card-cell:clamp(16px,6.2vw,28px)]"
}

const ViewIcons: Readonly<Record<ViewName, IconName>> = { front: "eye", side: "eye", top: "sunny" }

interface StageOptions {
  readonly model: PaintedTowersModel
  readonly puzzle: TowerPuzzle
  readonly text: Text
  readonly busy: boolean
  readonly turns: number
}

export const TowerStage = (h: Html.H<PaintedTowersMessage>, { model, puzzle, text, busy, turns }: StageOptions) => {
  const s = strings(text)
  const table = (structure: Structure, maxHeight: number, build: boolean) =>
    h.div
      .key("table")
      .class("relative flex-1 self-stretch min-w-0 min-h-0 @container-size")
      .children(
        Turntable(h, {
          structure,
          turns: model.turns,
          maxHeight,
          build,
          camera: !build,
          fresh: model.fresh,
          label: s.table,
          floorLabel: (number: number) => fill(s.floor, { number }),
          blockLabel: (block: Block) => fill(s.block, { color: blockName(text, block) }),
          cameraLabel: s.camera,
          frontLabel: s.views.front,
          sideLabel: s.views.side,
          onColumn: (x: number, z: number) => PaintedTowersMessage.TappedColumn({ x, z }),
          onSpin: (spun: number) => PaintedTowersMessage.SpunTable({ turns: spun })
        })
      )
  const playArea = "absolute inset-0 flex items-center gap-4 tall:flex-col tall:gap-2"
  const stageFor = () => {
    if (puzzle.kind === "net") {
      const done = model.folding || model.result === "solved"
      return [
        CubeNet(h, {
          cells: puzzle.cells,
          colors: puzzle.colors,
          marked: puzzle.marked,
          answer: done ? puzzle.answer : null,
          shake: model.shake,
          fold: done ? config.fold.done : model.hint ? config.fold.hint : 0,
          label: s.net,
          faceLabel: (block: Block) => fill(s.square, { color: blockName(text, block) }),
          onFace: busy ? null : (index: number) => PaintedTowersMessage.TappedNetFace({ index })
        })
      ]
    }
    if (puzzle.kind === "spin") {
      const seen = frontView(turnBy(puzzle.structure, turns), puzzle.height)
      return [
        h.div
          .key(`spin-${model.seed}-${model.round}`)
          .class(playArea)
          .children(
            h.div
              .key("cards")
              .class(CardsClass.single)
              .children(
                Postcard(h, {
                  key: `front-${model.snaps}`,
                  grid: puzzle.card,
                  icon: "camera",
                  tone: "bg-sun",
                  label: s.goalCard,
                  caption: s.goalCard,
                  matched: model.result === "solved",
                  matchedLabel: s.matched,
                  wrong: model.hint ? viewMismatches(seen, puzzle.card) : [],
                  shake: model.result === "oops"
                }),
                Postcard(h, {
                  key: "seen",
                  grid: seen,
                  icon: "eye",
                  tone: "bg-card",
                  label: s.seenCard,
                  caption: s.seenCard,
                  matched: false,
                  matchedLabel: s.matched,
                  wrong: [],
                  shake: false
                })
              ),
            table(puzzle.structure, puzzle.height, false)
          )
      ]
    }
    const built = builtOf(model, puzzle.target.size)
    return [
      h.div
        .key(`build-${model.seed}-${model.round}`)
        .class(playArea)
        .children(
          h.div
            .key("cards")
            .class(CardsClass.several)
            .children(
              puzzle.views.map((view) => {
                const want = viewOf(puzzle.target, view, puzzle.height)
                const have = viewOf(built, view, puzzle.height)
                return Postcard(h, {
                  key: view,
                  grid: want,
                  icon: ViewIcons[view],
                  tone: ViewTones[view],
                  label: s.views[view],
                  matched: sameView(want, have),
                  matchedLabel: s.matched,
                  wrong: model.hint ? viewMismatches(have, want) : [],
                  shake: false
                })
              })
            ),
          table(built, puzzle.height, true)
        )
    ]
  }
  return [
    ...stageFor(),
    model.result === "solved" && !model.finished
      ? h.div
          .key(`cheer-${model.round}`)
          .class("pointer-events-none absolute inset-x-0 top-2 z-10 grid place-items-center")
          .children(
            h.span
              .class(
                "grid place-items-center size-20 border-4 border-ink rounded-full bg-sun shadow-hard-5 motion-safe:animate-swirl tall:size-14"
              )
              .children(Icon(h, "sticker", "size-12 tall:size-9"))
          )
      : null,
    model.finished
      ? FinishCard(h, {
          look: "spotlight",
          title: s.finished,
          art: Blocks.slice(0, 4).map((block, index) =>
            h.span
              .key(block)
              .class(
                "block size-14 border-3 border-ink rounded-lg shadow-hard-2 motion-safe:animate-bounce narrow:size-11"
              )
              .style({ background: BlockColors[block], animationDelay: `${index * 120}ms` })
          ),
          actions: [
            PanelButton(h, {
              icon: "play",
              label: s.again,
              message: PaintedTowersMessage.ClickedAgain(),
              tone: "primary",
              big: true
            }),
            PanelButton(h, {
              icon: "grid",
              label: s.done,
              message: PaintedTowersMessage.ClickedBack(),
              tone: "done",
              big: true
            })
          ]
        })
      : null
  ]
}
