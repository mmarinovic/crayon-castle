import type { Html } from "@effect/ui/html"
import { ToggleGroup } from "@effect/ui-kit"
import { SeasonalThemes, themeLabels } from "../../../catalog/packs.ts"
import type { Text } from "../../../i18n/text.ts"

import type { Picture } from "../../../domain/picture.ts"
import type { ThemeFilter } from "../../../domain/preferences.ts"
import { LibraryMessage } from "../library-message.ts"
import { ui } from "../../../styles/ui.ts"
import { PackArt } from "./pack-art.ts"

const ChipArt = {
  frame: "size-10 border-2 group-data-pressed:border-white",
  icon: "flex-none size-[22px]"
}

export interface CategoryBarOptions {
  readonly theme: ThemeFilter
  readonly pictures: ReadonlyArray<Picture>
  readonly hasPictures: (theme: ThemeFilter) => boolean
}

export const CategoryBar = (h: Html.H<LibraryMessage>, options: CategoryBarOptions, text: Text) => {
  const labels = themeLabels(text)
  const themes = labels.filter(
    (theme) => theme.id === "all" || theme.id === options.theme || options.hasPictures(theme.id)
  )
  return ToggleGroup(h, {
    key: "categories",
    props: { value: [options.theme], items: themes.map((theme) => ({ value: theme.id })) },
    onEmit: ({ value }) => {
      const theme = labels.find((item) => item.id === value[0])?.id
      return theme ? LibraryMessage.PickedTheme({ theme }) : undefined
    },
    view: (toggleGroup) =>
      toggleGroup
        .root(
          h.div
            .class("flex gap-2 overflow-x-auto pt-1 px-0.5 pb-2 mask-r-from-92%", ui.hideScrollbar)
            .attr("aria-label", text.strings.ui.packsLabel)
        )
        .children(
          themes.map((theme) =>
            toggleGroup
              .item({
                element: h.button.class(
                  "group flex-none inline-flex items-center gap-1.5 min-h-12 py-1 pr-4 pl-1 rounded-full text-base whitespace-nowrap data-pressed:bg-ink data-pressed:text-white",
                  SeasonalThemes.includes(theme.id) ? "bg-meadow" : "bg-snow"
                ),
                value: theme.id
              })
              .children(PackArt(h, theme.id, options.pictures, ChipArt), h.span.children(theme.label))
          )
        )
  })
}
