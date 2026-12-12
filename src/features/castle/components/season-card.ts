import type { Html } from "@effect/ui/html"
import { seasonAppsFor } from "../../../catalog/castle.ts"
import type { CastleApp } from "../../../catalog/castle.ts"
import { PackCovers, SeasonalPacks } from "../../../catalog/packs.ts"
import { coverUrl, Pictures } from "../../../catalog/pictures.ts"
import { Icon } from "../../../components/icon.ts"
import { packDescription, packName } from "../../../i18n/content.ts"
import { plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { AppRoute } from "../../../routes.ts"
import { button } from "../../../styles/ui.ts"
import { CastleMessage } from "../castle-message.ts"
import { roomBadge, RoomTones } from "./room-tones.ts"

type SeasonalPack = (typeof SeasonalPacks)[number]

const AppChip = (h: Html.H<CastleMessage>, app: CastleApp, text: Text) =>
  h.button
    .key(app.id)
    .class(button("plain", "gap-2"), "pl-1.5")
    .attr("type", "button")
    .on("click", CastleMessage.ClickedRoute({ route: app.route }))
    .children(
      h.span
        .class(roomBadge, "size-9 border-2 rounded-xl", RoomTones[app.room].badge)
        .children(Icon(h, app.icon, "size-6")),
      h.span.children(text.strings.apps[app.id].name)
    )

const SeasonCard = (h: Html.H<CastleMessage>, pack: SeasonalPack, text: Text) => {
  const pictures = Pictures.filter((picture) => picture.theme === pack.id)
  const cover = pictures.find((picture) => picture.id === PackCovers[pack.id]) ?? pictures[0]
  const name = packName(pack, text.language)
  const openPack = CastleMessage.ClickedRoute({ route: AppRoute.Pack({ params: { pack: pack.id } }) })
  return h.section
    .key(pack.id)
    .class(
      "flex items-center gap-5 p-5 border-3 border-ink rounded-5xl bg-blush shadow-hard-5 small:flex-col small:items-stretch small:gap-4 small:p-4"
    )
    .attr("aria-label", name)
    .children(
      h.button
        .class(
          "flex-none grid place-items-center size-32 overflow-hidden border-3 border-ink rounded-full bg-white shadow-hard-3 transition-transform duration-150 hover:-rotate-3 active:translate-[3px] active:shadow-hard-2 motion-reduce:transition-none small:self-center small:size-28"
        )
        .attrs({ type: "button", "aria-label": name })
        .on("click", openPack)
        .children(
          cover === undefined
            ? Icon(h, "sparkle", "size-14")
            : h.img.class("block size-[88%]").attrs({ src: coverUrl(cover), alt: "", decoding: "async" })
        ),
      h.div
        .class("flex flex-col gap-2.5 min-w-0")
        .children(
          h.span
            .class(
              "self-start px-3 py-1 border-2 border-ink rounded-full bg-card font-display text-[0.95rem] whitespace-nowrap"
            )
            .children(
              `${text.strings.ui.seasonLabel} · ${plural(text, text.strings.ui.pictureCount, pictures.length)}`
            ),
          h.h2.class("m-0 font-display text-[clamp(1.6rem,3.6vw,2.2rem)] leading-[1.05]").children(name),
          h.p.class("m-0 text-muted font-semibold leading-snug").children(packDescription(pack, text.language)),
          h.div
            .class("flex flex-wrap gap-2.5")
            .children(
              h.button
                .class(button("primary", "gap-2"))
                .attr("type", "button")
                .on("click", openPack)
                .children(Icon(h, "fill"), h.span.children(text.strings.ui.seasonColor)),
              ...seasonAppsFor(pack.id).map((app) => AppChip(h, app, text))
            )
        )
    )
}

export const SeasonCards = (h: Html.H<CastleMessage>, text: Text) =>
  SeasonalPacks.map((pack) => SeasonCard(h, pack, text))
