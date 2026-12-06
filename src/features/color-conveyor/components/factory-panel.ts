import type { Html } from "@effect/ui/html"
import { GameHeader } from "../../../components/game-header.ts"
import { Icon } from "../../../components/icon.ts"
import { AppConfig } from "../../../config.ts"
import type { AgeBand } from "../../../domain/age-band.ts"
import type { Preferences } from "../../../domain/preferences.ts"
import { allSlots, framesOf, hasGate, hintFor, isFull, machineAt, oopsTrace } from "../../../engine/color-conveyor.ts"
import type { Machine, Puzzle } from "../../../engine/color-conveyor.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { titleFit } from "../../../styles/ui.ts"
import { AgeChip } from "../../../components/game-kit/age-chip.ts"
import { Bubble, PanelButton } from "../../../components/game-kit/brain-kit.ts"
import { LevelMeter } from "../../../components/game-kit/level-meter.ts"
import { RoundDots } from "../../../components/game-kit/round-dots.ts"
import { FinishCard } from "../../../components/game-kit/finish-card.ts"
import { ColorConveyorMessage } from "../color-conveyor-message.ts"
import type { ColorConveyorModel } from "../color-conveyor-message.ts"
import { MachineIcon, MarbleArt } from "./factory-art.ts"
import { FactoryBoards } from "./factory-board.ts"

type H = Html.H<ColorConveyorMessage>

const Game = "color-conveyor" as const
const config = AppConfig.colorConveyor

const strings = (text: Text) => text.strings.games[Game]

const paintName = (text: Text, paint: string): string => {
  const paints: Readonly<Record<string, string>> = strings(text).paints
  return paints[paint] ?? paint
}

const machineName = (text: Text, machine: Machine): string => {
  const names = strings(text).machines
  return machine.kind === "cap" ? names.cap : fill(names[machine.kind], { color: paintName(text, machine.color) })
}

const isBusy = (model: ColorConveyorModel): boolean => model.running || model.result === "solved" || model.finished

export const FactoryHeader = (
  h: H,
  model: ColorConveyorModel,
  level: number,
  band: AgeBand,
  text: Text,
  preferences: Preferences
) => {
  const s = strings(text)
  return [
    h.div
      .key("title")
      .class(titleFit)
      .children(
        GameHeader(h, {
          text,
          title: text.strings.apps[Game].name,
          speak: { text: s.intro, preferences }
        })
      ),
    LevelMeter(h, { look: "badge", level, label: fill(s.level, { level }), bumped: model.bumped }),
    AgeChip(h, {
      variant: "menu",
      look: "row",
      band,
      open: model.ageOpen,
      label: s.age,
      groupLabel: s.pickAge,
      bandLabel: (picked) => fill(s.ageBand, { band: picked }),
      toggle: ColorConveyorMessage.ToggledAge(),
      pick: (picked) => ColorConveyorMessage.PickedAge({ band: picked })
    })
  ]
}

export const FactoryStage = (h: H, model: ColorConveyorModel, puzzle: Puzzle, text: Text) => {
  const s = strings(text)
  const busy = isBusy(model)
  const slots = allSlots(puzzle.layout).map((slot, index) => {
    const machine = machineAt(puzzle, model.placement, slot)
    return {
      slot,
      machine,
      label:
        machine === null
          ? slot === "gate"
            ? s.gate
            : fill(s.slot, { number: index + 1 })
          : fill(s.remove, { machine: machineName(text, machine) }),
      selected: model.selected === slot,
      hinted: model.hint?.slot === slot,
      fresh: model.fresh === slot,
      busy
    }
  })
  return [
    h.div
      .key(`board-${model.seed}`)
      .class("absolute inset-0")
      .children(
        FactoryBoards(h, {
          layout: puzzle.layout,
          slots,
          targets: puzzle.targets,
          frames: framesOf(puzzle, model.placement),
          frame: model.frame,
          active: model.running || model.result !== "none",
          rejected: model.result === "oops",
          trace: model.result === "oops" ? oopsTrace(puzzle, model.placement) : {},
          inputs: puzzle.inputs.length,
          cheer: model.result === "solved",
          labels: { board: s.board, hopper: s.hopper, box: s.box, reject: s.reject },
          onSlot: (slot: string) => ColorConveyorMessage.ClickedSlot({ slot })
        })
      ),
    model.finished &&
      FinishCard(h, {
        look: "spotlight",
        title: s.finished,
        art: [
          Icon(h, "sticker", "size-10 text-sun motion-safe:animate-spin"),
          ...Object.values(puzzle.targets).map((marble, index) =>
            h.svg
              .key(String(index))
              .class("size-24 motion-safe:animate-bounce narrow:size-18")
              .attrs({ viewBox: "-34 -34 68 68", "aria-hidden": "true" })
              .children(MarbleArt(h, marble, 30))
          ),
          Icon(h, "sticker", "size-10 text-pink motion-safe:animate-spin")
        ],
        actions: [
          PanelButton(h, {
            icon: "play",
            label: s.again,
            message: ColorConveyorMessage.ClickedAgain(),
            tone: "primary",
            big: true
          }),
          PanelButton(h, {
            icon: "grid",
            label: s.done,
            message: ColorConveyorMessage.ClickedBack(),
            tone: "done",
            big: true
          })
        ]
      })
  ]
}

export const FactorySide = (h: H, model: ColorConveyorModel, puzzle: Puzzle, level: number, text: Text) => {
  const s = strings(text)
  const busy = isBusy(model)
  const placedIds = new Set(Object.values(model.placement))
  const full = isFull(puzzle, model.placement)
  const hintPiece = model.hint?.piece ?? null
  const showHand = level <= config.handUntilLevel && placedIds.size === 0 && model.result === "none" && !model.running
  const handPiece = showHand ? (hintFor(puzzle, {})?.piece ?? null) : null
  const glowHint = model.fails >= config.hintAfter && model.hint === null && !busy
  const bubble =
    model.result === "solved"
      ? Bubble(h, {
          key: "solved",
          tone: "bg-mint",
          icon: "sticker",
          children: [model.bumped ? s.levelUp : s.solved]
        })
      : model.result === "oops"
        ? Bubble(h, { key: `oops-${model.fails}`, tone: "bg-blush", icon: "eye", children: [s.oops] })
        : Bubble(h, {
            key: `tip-${hasGate(puzzle.layout)}`,
            tone: "bg-butter",
            icon: hasGate(puzzle.layout) ? "eye" : "gear",
            children: [hasGate(puzzle.layout) ? s.tipGate : s.tip]
          })
  const tray = h.div
    .key("tray")
    .class("flex flex-wrap justify-center gap-2 tall:gap-1.5")
    .attrs({ role: "group", "aria-label": s.tray })
    .children(
      puzzle.pieces.map((piece) => {
        const placed = placedIds.has(piece.id)
        return h.button
          .key(piece.id)
          .class(
            "relative grid place-items-center size-[76px] p-1 border-3 border-ink rounded-3xl bg-cream shadow-hard-3 transition-[transform,opacity] duration-150 active:scale-90 active:shadow-hard-2 motion-reduce:transition-none disabled:opacity-40 tall:size-[62px] tall:rounded-2xl",
            placed && "opacity-30 bg-snow shadow-none scale-90",
            hintPiece === piece.id && "outline-4 outline-offset-2 outline-sun motion-safe:animate-bounce"
          )
          .attrs({ type: "button", "aria-label": machineName(text, piece.machine), "aria-pressed": String(placed) })
          .disabled(busy)
          .on("click", ColorConveyorMessage.PickedPiece({ piece: piece.id }))
          .children(
            MachineIcon(h, piece.machine, "size-full"),
            showHand &&
              piece.id === handPiece &&
              h.span
                .class(
                  "pointer-events-none absolute -bottom-3 -right-3 grid place-items-center size-11 rounded-full bg-sun border-3 border-ink shadow-hard-2 motion-safe:animate-bounce tall:size-9"
                )
                .attr("aria-hidden", "true")
                .children(Icon(h, "hand", "size-6 tall:size-5"))
          )
      })
    )
  return [
    bubble,
    tray,
    h.div
      .key("actions")
      .class("grid grid-cols-2 gap-2 tall:flex")
      .children(
        PanelButton(h, {
          icon: "bulb",
          label: s.hint,
          message: ColorConveyorMessage.ClickedHint(),
          glow: glowHint,
          disabled: busy,
          iconOnlyWhenTall: true
        }),
        PanelButton(h, {
          icon: "trash",
          label: s.clear,
          message: ColorConveyorMessage.ClickedClear(),
          disabled: busy || placedIds.size === 0,
          iconOnlyWhenTall: true
        }),
        PanelButton(h, {
          icon: "lever",
          label: s.lever,
          message: ColorConveyorMessage.ClickedLever(),
          tone: "done",
          big: true,
          wide: true,
          glow: full && !busy && model.result === "none",
          disabled: busy || placedIds.size === 0
        })
      ),
    RoundDots(h, {
      look: "checks",
      done: model.round,
      total: config.roundsPerSession,
      label: fill(s.rounds, { done: model.round, total: config.roundsPerSession })
    })
  ]
}
