import type { Html } from "@effect/ui/html"
import { SeasonalThemes, themeLabels } from "../../../catalog/packs.ts"
import { plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"

import type { Picture } from "../../../domain/picture.ts"
import type { ThemeFilter } from "../../../domain/preferences.ts"
import { LibraryMessage } from "../library-message.ts"
import { PackArt } from "./pack-art.ts"

const ShelfArt = { frame: "w-[min(150px,100%)] aspect-square h-auto border-3", icon: "flex-none size-14" }

export interface PackShelfOptions {
  readonly pictures: ReadonlyArray<Picture>
  readonly countFor: (theme: ThemeFilter) => number
}

export const PackShelf = (h: Html.H<LibraryMessage>, options: PackShelfOptions, text: Text) =>
  h.nav
    .class("grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] small:grid-cols-2 gap-[22px] small:gap-3.5 pt-2")
    .attr("aria-label", text.strings.ui.packsLabel)
    .children(
      themeLabels(text)
        .filter((theme) => theme.id !== "all" && (theme.id === "custom" || options.countFor(theme.id) > 0))
        .map((theme) => {
          const count = options.countFor(theme.id)
          return h.button
            .key(theme.id)
            .class(
              "relative flex flex-col items-center gap-1.5 pt-[18px] px-3 pb-4 border-3 border-ink rounded-[28px] shadow-hard-5 text-center cursor-pointer transition-transform duration-120 active:translate-[3px] active:shadow-hard-2",
              SeasonalThemes.includes(theme.id) ? "bg-leaf" : "bg-card"
            )
            .attr("type", "button")
            .on("click", LibraryMessage.PickedTheme({ theme: theme.id }))
            .children(
              PackArt(h, theme.id, options.pictures, ShelfArt),
              h.span.class("font-display text-[1.3rem] small:text-[1.1rem] leading-[1.15]").children(theme.label),
              count > 0 &&
                h.span.class("text-muted text-[0.9rem]").children(plural(text, text.strings.ui.pictureCount, count)),
              SeasonalThemes.includes(theme.id) &&
                h.span
                  .class(
                    "absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-red text-white text-[0.75rem] tracking-[0.06em] uppercase"
                  )
                  .children(text.strings.ui.newBadge)
            )
        })
    )
