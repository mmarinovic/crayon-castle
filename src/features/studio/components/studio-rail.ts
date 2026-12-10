import type { Html } from "@effect/ui/html"
import { HowToPlayButton } from "../../../components/how-to-play.ts"
import { Button, ToggleGroup } from "@effect/ui-kit"
import type { Text } from "../../../i18n/text.ts"
import { ColoringMode } from "../../../domain/coloring.ts"
import { Icon } from "../../../components/icon.ts"
import { soundLook } from "../../../components/game-kit/sound-toggle.ts"
import type { IconName } from "../../../components/icon.ts"
import { button, ui } from "../../../styles/ui.ts"
import { StudioMessage } from "../studio-message.ts"

const railItem =
  "flex flex-col items-center justify-center gap-0.5 w-16 min-h-[60px] py-1.5 px-0.5 rounded-2xl compact:w-auto compact:min-w-[44px] compact:px-0.5 compact:min-h-[52px]"
const railIcon = "flex-none size-[26px]"
const railLabel = "text-[0.78rem] leading-[1.1] whitespace-nowrap compact:text-[0.7rem]"
const menuItem =
  "flex items-center gap-2.5 min-h-12 py-1.5 px-3 rounded-xl text-base text-left whitespace-nowrap hover:bg-snow"

const Modes = ColoringMode.literals
const ModeIcons: Record<ColoringMode, IconName> = { fill: "fill", brush: "brush", pen: "pen", sticker: "sticker" }

const pickedMode = (value: ReadonlyArray<string>) => {
  const mode = Modes.find((candidate) => candidate === value[0])
  return mode ? StudioMessage.PickedMode({ mode }) : undefined
}

const RailButton = (h: Html.H<StudioMessage>, icon: IconName, label: string, message: StudioMessage) =>
  Button(h, { onPress: message })
    .class(railItem)
    .attr("aria-label", label)
    .children(Icon(h, icon, railIcon), h.span.class(railLabel).children(label))

const Menu = (h: Html.H<StudioMessage>, sound: boolean, text: Text) => {
  const look = soundLook(sound, text)
  return h.div
    .class(
      "absolute bottom-0 left-[calc(100%+14px)] z-21 flex flex-col gap-1 min-w-[190px] p-2 border-3 border-ink rounded-3xl bg-card shadow-hard compact:left-auto compact:right-0 compact:bottom-[calc(100%+12px)]"
    )
    .attr("role", "menu")
    .children(
      Button(h, { onPress: StudioMessage.ClickedStartOver() })
        .class(menuItem)
        .attr("role", "menuitem")
        .children(Icon(h, "trash"), text.strings.ui.startOver),
      Button(h, { onPress: StudioMessage.ToggledSound({ sound: !sound }) })
        .class(menuItem)
        .attr("role", "menuitemcheckbox")
        .attr("aria-checked", String(sound))
        .children(Icon(h, look.icon), look.label)
    )
}

export interface StudioRailOptions {
  readonly mode: ColoringMode
  readonly sound: boolean
  readonly menuOpen: boolean
  readonly inspire: boolean | null
}

export const StudioRail = (h: Html.H<StudioMessage>, options: StudioRailOptions, text: Text) =>
  h.nav
    .class(
      `[grid-area:rail] self-center flex flex-col items-center gap-1.5 py-2 px-1.5 ${ui.tray} compact:flex-row compact:self-stretch compact:justify-around compact:gap-1 compact:px-1 compact:py-1 compact:rounded-3xl`
    )
    .children(
      ToggleGroup(h, {
        key: "mode",
        props: { value: [options.mode], items: Modes.map((value) => ({ value })) },
        onEmit: ({ value }) => pickedMode(value),
        view: (toggleGroup) =>
          toggleGroup
            .root(
              h.div
                .class("flex flex-col compact:flex-row gap-1.5 compact:gap-0")
                .attr("aria-label", text.strings.ui.howToColor)
            )
            .children(
              Modes.map((mode) =>
                toggleGroup
                  .item({ element: h.button.class(railItem, "data-pressed:bg-sun"), value: mode })
                  .attr("aria-label", text.strings.modes[mode].title)
                  .attr("title", text.strings.modes[mode].title)
                  .children(
                    Icon(h, ModeIcons[mode], railIcon),
                    h.span.class(railLabel).children(text.strings.modes[mode].short)
                  )
              )
            )
      }),
      h.span.class("w-9 h-[3px] rounded-[3px] bg-line compact:w-[3px] compact:h-8"),
      RailButton(h, "undo", text.strings.ui.undo, StudioMessage.ClickedUndo()),
      options.inspire !== null &&
        Button(h, { onPress: StudioMessage.ToggledInspire() })
          .class(railItem, options.inspire && "bg-sun")
          .attr("aria-label", options.inspire ? text.strings.ui.inspireOn : text.strings.ui.inspire)
          .attr("aria-pressed", String(options.inspire))
          .children(Icon(h, "bulb", railIcon), h.span.class(railLabel).children(text.strings.ui.inspire)),
      h.div.class("relative").children(
        Button(h, { onPress: StudioMessage.ToggledMenu() })
          .class(railItem, options.menuOpen && "bg-sun")
          .attr("aria-label", text.strings.ui.more)
          .attr("aria-haspopup", "menu")
          .attr("aria-expanded", String(options.menuOpen))
          .children(Icon(h, "more", railIcon), h.span.class(railLabel).children(text.strings.ui.more)),
        options.menuOpen && [
          Button(h, { onPress: StudioMessage.ToggledMenu() })
            .class("fixed inset-0 z-20 p-0 bg-transparent cursor-default")
            .attr("aria-label", text.strings.ui.cancel)
            .attr("tabindex", "-1"),
          Menu(h, options.sound, text)
        ]
      )
    )

export const StudioHead = (h: Html.H<StudioMessage>, title: string, text: Text) =>
  h.header
    .class("[grid-area:head] flex items-center gap-2.5 min-w-0")
    .children(
      h.h2
        .class(
          "flex-1 min-w-0 m-0 overflow-hidden font-display text-[1.4rem] text-ellipsis whitespace-nowrap compact:text-[1.15rem]"
        )
        .children(title),
      HowToPlayButton(h, text.strings.ui.howToPlay),
      Button(h, { onPress: StudioMessage.ClickedDone() })
        .class(button("done"))
        .children(Icon(h, "check"), h.span(text.strings.ui.done))
    )
