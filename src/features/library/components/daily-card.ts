import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { Artwork } from "../../../domain/artwork.ts"
import type { Picture } from "../../../domain/picture.ts"
import { LibraryMessage } from "../library-message.ts"
import { ui } from "../../../styles/ui.ts"
import { Thumbnail } from "./picture-grid.ts"
import { pictureName } from "../../../i18n/content.ts"
import type { Text } from "../../../i18n/text.ts"

export const DailyCard = (h: Html.H<LibraryMessage>, picture: Picture, artwork: Artwork | undefined, text: Text) =>
  h.button
    .class(
      "flex items-center gap-[18px] py-3 pr-[22px] pl-3 border-3 border-ink rounded-[28px] bg-butter shadow-hard-5 text-left",
      ui.press
    )
    .attr("type", "button")
    .attr("aria-label", `${text.strings.ui.pictureOfTheDay}: ${pictureName(picture, text.language)}`)
    .on("click", LibraryMessage.ClickedPicture({ pictureId: picture.id }))
    .children(
      h.div
        .class("flex-none w-[clamp(110px,22vw,160px)] overflow-hidden border-3 border-ink rounded-2xl")
        .children(Thumbnail(h, picture, artwork)),
      h.div
        .class("flex flex-col gap-1 min-w-0")
        .children(
          h.span
            .class("flex items-center gap-1.5 text-grape text-[0.9rem] tracking-[0.06em] uppercase")
            .children(Icon(h, "sparkle"), text.strings.ui.pictureOfTheDay),
          h.span
            .class("font-display text-[clamp(1.4rem,3.5vw,2rem)] leading-[1.1]")
            .children(pictureName(picture, text.language)),
          h.span
            .class(
              "self-start mt-1.5 px-4 py-1.5 border-3 border-ink rounded-full bg-pink text-white font-display text-[1.1rem]"
            )
            .children(artwork === undefined ? text.strings.ui.pictureOfTheDayAction : text.strings.ui.keepGoing)
        )
    )
