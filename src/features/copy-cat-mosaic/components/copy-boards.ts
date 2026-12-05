import { Mount } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import { CopyColorNames, copyColor } from "../../../constants/copy-cat-mosaic.ts"
import { Blank, sourceCell } from "../../../engine/copy-cat-mosaic.ts"
import type { Twist } from "../../../engine/copy-cat-mosaic.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { BigButton } from "../../../components/game-kit/play-controls.ts"
import { CopyCatMosaicMessage } from "../copy-cat-mosaic-message.ts"
import type { CopyCatMosaicModel } from "../copy-cat-mosaic-message.ts"
import { TrackTilePaint } from "./tile-paint.ts"

const Game = "copy-cat-mosaic" as const

const TwistIcons: Readonly<Record<Twist, IconName>> = {
  copy: "grid",
  mirror: "mirror",
  turn: "spinRight",
  memory: "eye"
}

const colorName = (text: Text, color: number): string =>
  color === Blank ? text.strings.games[Game].blank : text.strings.games[Game].colors[CopyColorNames[color] ?? "red"]

const Tile = (
  h: Html.H<CopyCatMosaicMessage>,
  options: {
    readonly grid: "model" | "yours"
    readonly cell: number
    readonly color: number
    readonly size: number
    readonly hinted: boolean
    readonly wobbleKey: string | null
    readonly popKey: string | null
    readonly active: boolean
    readonly label: string
  }
) =>
  h.button
    .key(`${options.grid}-${options.cell}-${options.wobbleKey ?? ""}-${options.popKey ?? ""}`)
    .class(
      "relative size-full min-w-0 min-h-0 rounded-[22%] border-ink touch-none",
      options.size >= 5 ? "border-2" : "border-3",
      options.color === Blank ? "bg-white border-dashed border-muted/60" : "shadow-[inset_0_-4px_0_rgba(0,0,0,0.18)]",
      options.active ? "cursor-pointer" : "cursor-default",
      options.hinted && "outline-4 outline-offset-1 outline-sun motion-safe:animate-pulse",
      options.wobbleKey !== null && "outline-4 outline-offset-1 outline-pink motion-safe:animate-bounce",
      options.popKey !== null && "motion-safe:animate-swirl"
    )
    .style(options.color === Blank ? {} : { background: copyColor(options.color) })
    .attrs({ type: "button", "data-cell": String(options.cell), "aria-label": options.label })
    .disabled(!options.active)
    .on("click", CopyCatMosaicMessage.TouchedTile({ grid: options.grid, cell: options.cell }))
    .children(
      options.color !== Blank &&
        h.span.class("absolute left-[16%] top-[14%] w-[30%] h-[18%] rounded-full bg-white/35 pointer-events-none")
    )

const GridView = (
  h: Html.H<CopyCatMosaicMessage>,
  options: {
    readonly grid: "model" | "yours"
    readonly cells: ReadonlyArray<number>
    readonly size: number
    readonly active: boolean
    readonly hinted: number | null
    readonly wobble: ReadonlyArray<number>
    readonly wobbles: number
    readonly popCell: number | null
    readonly pops: number
    readonly label: string
    readonly round: number
    readonly text: Text
    readonly sizing: string
  }
) =>
  h.div
    .class(
      "grid aspect-square p-[3%] border-4 border-ink rounded-3xl shadow-hard-5 compact:rounded-2xl compact:shadow-hard-3",
      options.grid === "model" ? "bg-lilac" : "bg-butter",
      options.sizing,
      options.size >= 5 ? "gap-[1.5%]" : "gap-[3%]"
    )
    .style({
      gridTemplateColumns: `repeat(${options.size}, minmax(0, 1fr))`,
      gridTemplateRows: `repeat(${options.size}, minmax(0, 1fr))`
    })
    .attrs({ role: "group", "aria-label": options.label })
    .onMount(
      TrackTilePaint({ grid: `${options.grid}-${options.round}-${options.active}` }).pipe(
        Mount.map((cell) => CopyCatMosaicMessage.TouchedTile({ grid: options.grid, cell }))
      )
    )
    .children(
      options.cells.map((color, cell) =>
        Tile(h, {
          grid: options.grid,
          cell,
          color,
          size: options.size,
          hinted: options.hinted === cell,
          wobbleKey: options.wobble.includes(cell) ? `w${options.wobbles}` : null,
          popKey: options.popCell === cell ? `p${options.pops}` : null,
          active: options.active,
          label: fill(options.text.strings.games[Game].tile, {
            row: Math.floor(cell / options.size) + 1,
            column: (cell % options.size) + 1,
            color: colorName(options.text, color)
          })
        })
      )
    )

const Curtain = (h: Html.H<CopyCatMosaicMessage>, label: string, sizing: string, peek: boolean) =>
  h.button
    .class(
      ui.press,
      "grid place-items-center aspect-square border-4 border-ink rounded-3xl bg-grape text-white shadow-hard-5 compact:rounded-2xl compact:shadow-hard-3",
      sizing
    )
    .attrs({ type: "button", "aria-label": label })
    .disabled(!peek)
    .on("click", CopyCatMosaicMessage.ClickedPeek())
    .children(
      h.span
        .class("flex flex-col items-center gap-2 font-display text-[1.3rem] compact:text-[1rem]")
        .children(Icon(h, "eye", "size-[40%] min-w-10 min-h-10 max-w-20 max-h-20"), label)
    )

const TwistMarker = (h: Html.H<CopyCatMosaicMessage>, twist: Twist, label: string) =>
  h.div
    .class(
      "flex-none flex flex-col items-center gap-1 tall:flex-row tall:gap-2",
      twist === "mirror" && "self-stretch justify-center"
    )
    .children(
      twist === "mirror" &&
        h.span.class(
          "w-1.5 flex-1 min-h-6 rounded-full bg-[repeating-linear-gradient(transparent_0_8px,var(--color-sky)_8px_16px)] tall:hidden"
        ),
      h.span
        .class(
          "inline-flex items-center gap-1.5 px-2.5 py-1.5 border-3 border-ink rounded-full bg-card shadow-hard-2 font-display text-[1rem] leading-none whitespace-nowrap compact:text-[0.85rem]",
          twist === "mirror" ? "bg-baby" : twist === "turn" ? "bg-sun" : twist === "memory" ? "bg-lilac" : "bg-card"
        )
        .children(Icon(h, TwistIcons[twist], "size-6 compact:size-5"), h.span.class("tall:inline").children(label)),
      twist === "mirror" &&
        h.span.class(
          "w-1.5 flex-1 min-h-6 rounded-full bg-[repeating-linear-gradient(transparent_0_8px,var(--color-sky)_8px_16px)] tall:hidden"
        )
    )

const Palette = (h: Html.H<CopyCatMosaicMessage>, model: CopyCatMosaicModel, text: Text) =>
  h.div
    .class("flex flex-none items-center justify-center gap-3 compact:gap-2")
    .attrs({ role: "group", "aria-label": text.strings.games[Game].palette })
    .children(
      Array.from({ length: model.colors }, (_, color) =>
        h.button
          .key(`color-${color}`)
          .class(
            "size-14 rounded-full border-4 border-ink transition-transform duration-150 active:scale-90 motion-reduce:transition-none compact:size-12",
            model.color === color ? "scale-115 shadow-picked" : "shadow-hard-3"
          )
          .style({ background: copyColor(color) })
          .attrs({
            type: "button",
            "aria-pressed": String(model.color === color),
            "aria-label": fill(text.strings.games[Game].paint, { color: colorName(text, color) })
          })
          .on("click", CopyCatMosaicMessage.ClickedColor({ color }))
      )
    )

const modelSizing = "w-[min(42cqw,calc(100cqh-96px))] tall:w-[min(52cqw,calc((100cqh-150px)*0.4))]"
const yoursSizing = "w-[min(42cqw,calc(100cqh-96px))] tall:w-[min(94cqw,calc((100cqh-150px)*0.6))]"

export const CopyBoards = (h: Html.H<CopyCatMosaicMessage>, model: CopyCatMosaicModel, text: Text) => {
  const strings = text.strings.games[Game]
  const designing = model.phase === "design"
  const hidden = model.twist === "memory" && model.phase === "playing" && !model.peeking
  const hintSource = model.hintCell === null ? null : sourceCell(model.hintCell, model.size, model.twist)
  const showTwist = !designing
  return h.div.class("relative flex-1 min-h-0 w-full @container-size").children(
    h.div.class("absolute inset-0 flex flex-col items-center justify-center gap-3 compact:gap-2").children(
      h.div.class("flex items-center justify-center gap-[3cqw] tall:flex-col tall:gap-2").children(
        hidden
          ? Curtain(h, strings.peek, modelSizing, true)
          : GridView(h, {
              grid: "model",
              cells: model.design,
              size: model.size,
              active: designing,
              hinted: hintSource,
              wobble: [],
              wobbles: model.wobbles,
              popCell: designing ? model.popCell : null,
              pops: model.pops,
              label: strings.model,
              round: model.round,
              text,
              sizing: designing ? yoursSizing : modelSizing
            }),
        showTwist && TwistMarker(h, model.twist, strings.twist[model.twist]),
        designing
          ? BigButton(h, {
              icon: "players",
              label: strings.passIt,
              message: CopyCatMosaicMessage.ClickedPass(),
              tone: "primary"
            })
          : GridView(h, {
              grid: "yours",
              cells: model.painted,
              size: model.size,
              active: model.phase === "playing",
              hinted: model.hintCell,
              wobble: model.wobble,
              wobbles: model.wobbles,
              popCell: designing ? null : model.popCell,
              pops: model.pops,
              label: strings.yours,
              round: model.round,
              text,
              sizing: yoursSizing
            })
      ),
      model.phase === "look"
        ? BigButton(h, {
            icon: "check",
            label: strings.check,
            message: CopyCatMosaicMessage.ClickedReady(),
            tone: "done"
          })
        : Palette(h, model, text)
    )
  )
}
