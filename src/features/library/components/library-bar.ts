import type { Html } from "@effect/ui/html"
import { Button, Input } from "@effect/ui-kit"
import logoUrl from "../../../../assets/logo.svg"
import { AppName } from "../../../constants/brand.ts"
import type { Text } from "../../../i18n/text.ts"
import { Icon } from "../../../components/icon.ts"
import { LibraryMessage } from "../library-message.ts"
import type { LibraryTab } from "../library-message.ts"

const barButton =
  "inline-flex items-center justify-center gap-1.5 min-h-12 px-4 py-1 border-3 border-ink rounded-full whitespace-nowrap no-underline"
const barButtonLabel = "narrow:hidden"

export interface LibraryBarOptions {
  readonly query: string
  readonly tab: LibraryTab
  readonly galleryCount: number
}

export const LibraryBar = (h: Html.H<LibraryMessage>, options: LibraryBarOptions, text: Text) =>
  h.header
    .class(
      "sticky top-[env(safe-area-inset-top,0px)] z-4 flex flex-wrap items-center gap-3 narrow:gap-2.5 -ml-(--gutter-left) -mr-(--gutter-right) pt-3.5 pb-2.5 pl-(--gutter-left) pr-(--gutter-right) bg-bg"
    )
    .children(
      Button(h, { onPress: LibraryMessage.ClickedHome() })
        .class("flex items-center gap-2 p-0 narrow:mr-auto")
        .attr("aria-label", text.strings.ui.castleLabel)
        .children(
          h.img.class("size-11 narrow:size-10").attrs({ src: logoUrl, alt: "" }),
          h.span
            .class("m-0 font-display text-[1.4rem] narrow:text-[1.2rem] whitespace-nowrap narrow:hidden")
            .children(AppName)
        ),
      h.label
        .class(
          "flex flex-[1_1_260px] narrow:order-5 narrow:basis-full items-center gap-2.5 min-w-0 min-h-12 py-1 pr-1.5 pl-4 border-3 border-ink rounded-full bg-card"
        )
        .children(
          Icon(h, "search"),
          h.span.class("sr-only").children(text.strings.ui.searchLabel),
          Input(h, {
            props: { value: options.query },
            onUpdate: ({ value }) => LibraryMessage.UpdatedSearch({ query: value })
          })
            .class("flex-1 min-w-0 border-0 bg-transparent text-ink text-[1.05rem] outline-none focus:outline-none")
            .attrs({
              type: "search",
              placeholder: text.strings.ui.searchPlaceholder,
              autocomplete: "off",
              enterkeyhint: "search"
            }),
          options.query.length > 0 &&
            Button(h, { onPress: LibraryMessage.ClickedClearSearch() })
              .class("grid place-items-center size-9 rounded-full bg-snow")
              .attr("aria-label", text.strings.ui.clearSearch)
              .children(Icon(h, "close"))
        ),
      Button(h, {
        onPress: LibraryMessage.SelectedTab({ tab: options.tab === "gallery" ? "pictures" : "gallery" })
      })
        .class(barButton, options.tab === "gallery" ? "bg-sun" : "bg-card")
        .attr("aria-pressed", String(options.tab === "gallery"))
        .children(
          Icon(h, "gallery"),
          h.span.class(barButtonLabel).children(text.strings.ui.galleryTab),
          options.galleryCount > 0 &&
            h.span
              .class("min-w-[22px] px-1.5 rounded-full bg-pink text-white text-[0.78rem] text-center")
              .children(String(options.galleryCount))
        )
    )
