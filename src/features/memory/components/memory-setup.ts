import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { ChoiceButton, ChoiceRow, Hint } from "../../../components/game-kit/play-controls.ts"
import { pickFrame } from "../../../components/game-kit/rail-layout.ts"
import { plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { button } from "../../../styles/ui.ts"
import { MemoryMessage } from "../memory-message.ts"
import { CardBack, CardsIcon } from "./memory-cards.ts"

export interface MemorySetupOptions<Header> {
  readonly header: Header
  readonly counts: ReadonlyArray<number>
  readonly chosen: number
  readonly players: number
}

export const MemorySetup = <Header extends View.Children<MemoryMessage>>(
  h: Html.H<MemoryMessage>,
  options: MemorySetupOptions<Header>,
  text: Text
) => {
  const strings = text.strings.games["memory"]
  return h.main.class(pickFrame).children(
    options.header,
    Hint(h, strings.intro),
    ChoiceRow(h, {
      label: strings.cardsLabel,
      children: options.counts.map((count) =>
        ChoiceButton(h, {
          key: String(count),
          label: plural(text, strings.cards, count),
          pressed: options.chosen === count,
          message: MemoryMessage.PickedCards({ cards: count })
        }).children(CardsIcon(h, count), h.span(String(count)))
      )
    }),
    ChoiceRow(h, {
      label: strings.playersLabel,
      children: [
        ChoiceButton(h, {
          key: "one",
          label: strings.onePlayer,
          pressed: options.players === 1,
          message: MemoryMessage.PickedPlayers({ players: 1 })
        }).children(Icon(h, "person", "size-9"), h.span(strings.onePlayer)),
        ChoiceButton(h, {
          key: "two",
          label: strings.twoPlayers,
          pressed: options.players === 2,
          message: MemoryMessage.PickedPlayers({ players: 2 })
        }).children(Icon(h, "players", "size-9"), h.span(strings.twoPlayers))
      ]
    }),
    h.div.class("flex flex-col items-center gap-6 pt-4").children(
      h.div
        .class("flex justify-center gap-3")
        .attr("aria-hidden", "true")
        .children(
          ["-rotate-8 translate-y-2", "-translate-y-1", "rotate-8 translate-y-2"].map((tilt) =>
            h.span
              .key(tilt)
              .class("relative block size-24 rounded-[14%] shadow-hard narrow:size-20", tilt)
              .children(CardBack(h))
          )
        ),
      h.button
        .class(button("primary", "gap-3"), "min-h-[72px] px-8 rounded-4xl font-display text-[1.6rem]")
        .attr("type", "button")
        .on("click", MemoryMessage.ClickedStart())
        .children(Icon(h, "cards", "size-9"), strings.start)
    )
  )
}
