import type { Html } from "@effect/ui/html"
import { GameHeader } from "../../../components/game-header.ts"
import { Icon } from "../../../components/icon.ts"
import { HuntPaints } from "../../../constants/color-hunt.ts"
import type { HuntColor, HuntLevel } from "../../../constants/color-hunt.ts"
import type { Preferences } from "../../../domain/preferences.ts"
import { plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { pickFrame } from "../../../components/game-kit/rail-layout.ts"
import { ChoiceButton, ChoiceRow } from "../../../components/game-kit/play-controls.ts"
import { ColorHuntMessage } from "../color-hunt-message.ts"
import type { ColorHuntModel, HuntRound } from "../color-hunt-message.ts"
import { HuntBoard } from "./hunt-board.ts"

const Game = "color-hunt" as const

const LevelThumb = (h: Html.H<ColorHuntMessage>, round: HuntRound | null) =>
  round === null
    ? null
    : HuntBoard(h, {
        scene: round.level.scene,
        wide: true,
        things: round.things(true),
        colors: round.deal.colors,
        found: [],
        cheering: [],
        hint: null,
        wrong: null,
        wiggles: 0,
        label: "",
        thingLabel: () => "",
        onTap: null
      })

const LevelCard = (
  h: Html.H<ColorHuntMessage>,
  options: {
    readonly toddler: boolean
    readonly index: number
    readonly level: HuntLevel
    readonly done: boolean
    readonly suggested: boolean
    readonly thumb: HuntRound | null
  },
  text: Text
) => {
  const strings = text.strings.games[Game]
  const label = plural(text, strings.levelLabel, options.level.colors.length, {
    scene: strings.scenes[options.level.scene]
  })
  return h.li.key(`${options.toddler ? "little" : "big"}-${options.level.id}`).children(
    h.button
      .class(
        ui.card,
        "w-full",
        options.done ? "bg-leaf" : "bg-card",
        options.suggested && "outline-4 outline-offset-4 outline-sun"
      )
      .attrs({ type: "button", "aria-label": label })
      .on("click", ColorHuntMessage.PickedLevel({ index: options.index }))
      .children(
        h.div
          .class("relative aspect-[3/2] overflow-hidden rounded-xl border-3 border-ink pointer-events-none")
          .children(
            LevelThumb(h, options.thumb),
            h.span
              .class(
                "absolute top-1.5 left-1.5 grid place-items-center size-9 border-3 border-ink rounded-full bg-card font-display text-[1.15rem] leading-none narrow:size-8"
              )
              .children(String(options.index + 1)),
            options.done &&
              h.span
                .class(
                  "absolute top-1.5 right-1.5 grid place-items-center size-9 border-3 border-ink rounded-full bg-sun narrow:size-8"
                )
                .children(Icon(h, "check", "size-5"))
          ),
        h.div.class("flex flex-col gap-1.5 px-1 pb-0.5").children(
          h.span.class(ui.cardName, "truncate").children(strings.scenes[options.level.scene]),
          h.span
            .class("flex flex-wrap gap-1")
            .attr("aria-hidden", "true")
            .children(
              options.level.colors.map((color) =>
                h.span
                  .key(color)
                  .class("size-4 border-2 border-ink rounded-full narrow:size-3.5")
                  .style({ background: HuntPaints[color].fill })
              )
            )
        )
      )
  )
}

const HunterIcon = (h: Html.H<ColorHuntMessage>, colors: ReadonlyArray<HuntColor>, big: boolean) =>
  h.span
    .class("flex flex-wrap justify-center gap-1 w-[58px]")
    .attr("aria-hidden", "true")
    .children(
      colors.map((color) =>
        h.span
          .key(color)
          .class("border-2 border-ink rounded-full", big ? "size-6" : "size-3.5")
          .style({ background: HuntPaints[color].fill })
      )
    )

export const Picker = (
  h: Html.H<ColorHuntMessage>,
  model: ColorHuntModel,
  levels: ReadonlyArray<HuntLevel>,
  thumbOf: (index: number) => HuntRound | null,
  done: ReadonlyArray<string>,
  suggested: number,
  text: Text,
  preferences: Preferences
) => {
  const strings = text.strings.games[Game]
  return h.main.class(pickFrame).children(
    GameHeader(h, {
      text,
      title: text.strings.apps[Game].name,
      speak: { text: text.strings.games[Game].intro, preferences }
    }),
    h.p
      .class(
        "m-0 inline-flex items-center gap-2 px-3.5 py-2 border-2 border-ink rounded-full bg-butter text-[0.98rem] narrow:text-[0.92rem]"
      )
      .children(Icon(h, "search", "size-5 flex-none"), strings.intro),
    ChoiceRow(h, {
      label: strings.who,
      children: [
        ChoiceButton(h, {
          key: "little",
          label: strings.little,
          pressed: model.toddler,
          message: ColorHuntMessage.PickedLittleHunter()
        }).children(HunterIcon(h, ["red", "blue"], true), h.span(strings.little)),
        ChoiceButton(h, {
          key: "big",
          label: strings.big,
          pressed: !model.toddler,
          message: ColorHuntMessage.PickedBigHunter()
        }).children(
          HunterIcon(h, ["red", "blue", "yellow", "green", "orange", "purple", "pink", "brown"], false),
          h.span(strings.big)
        )
      ]
    }),
    h.h2.class("m-0 font-display text-[1.3rem] leading-tight").children(strings.choose),
    h.ul
      .class(
        "m-0 p-0 list-none grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-5 narrow:grid-cols-2 narrow:gap-3"
      )
      .attr("aria-label", strings.choose)
      .children(
        levels.map((level, index) =>
          LevelCard(
            h,
            {
              toddler: model.toddler,
              index,
              level,
              done: done.includes(level.id),
              suggested: !model.toddler && index === suggested,
              thumb: thumbOf(index)
            },
            text
          )
        )
      )
  )
}
