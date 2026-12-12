import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import logoUrl from "../../../assets/logo.svg"
import { Rooms } from "../../catalog/castle.ts"
import { Icon } from "../../components/icon.ts"
import { AppName } from "../../constants/brand.ts"
import { RoomId } from "../../domain/castle.ts"
import type { Room } from "../../catalog/castle.ts"
import { LanguageCode } from "../../domain/language.ts"
import { textFor } from "../../i18n/text.ts"
import { AppRoute } from "../../routes.ts"
import type { Text } from "../../i18n/text.ts"
import { CastleEvents, CastleMessage } from "./castle-message.ts"
import { LocalBadge } from "./components/local-badge.ts"
import { LocalSheet } from "./components/local-sheet.ts"
import { AppCards } from "./components/app-cards.ts"
import { RoomCards } from "./components/room-cards.ts"
import { SeasonCards } from "./components/season-card.ts"
import { roomBadge, RoomTones } from "./components/room-tones.ts"

const title = "m-0 font-display text-[clamp(1.8rem,4.5vw,2.6rem)] leading-[1.05] text-balance"
const intro = "m-0 max-w-[60ch] text-muted font-semibold leading-normal"

const CastleHeader = (h: Html.H<CastleMessage>, text: Text) =>
  h.header.class("flex items-center gap-2.5 pt-3.5 pb-1").children(
    h.button
      .class("flex items-center gap-2.5 mr-auto p-0 rounded-2xl text-left")
      .attrs({ type: "button", "aria-label": text.strings.ui.castleLabel })
      .on("click", CastleMessage.ClickedRoute({ route: AppRoute.Home() }))
      .children(
        h.img.class("size-12").attrs({ src: logoUrl, alt: "" }),
        h.span.class("font-display text-[1.5rem] whitespace-nowrap small:sr-only").children(AppName)
      ),
    LocalBadge(h, text),
    h.button
      .class(
        "hidden small:grid place-items-center flex-none size-11 border-3 border-ink rounded-2xl shadow-hard-3 transition-transform duration-120 active:translate-[3px] active:shadow-press motion-reduce:transition-none",
        RoomTones.mine.badge
      )
      .attrs({ type: "button", "aria-label": text.strings.rooms.mine.name, title: text.strings.rooms.mine.name })
      .on("click", CastleMessage.ClickedRoute({ route: AppRoute.Room({ params: { room: "mine" } }) }))
      .children(Icon(h, "heart", "size-7"))
  )

const Home = (h: Html.H<CastleMessage>, text: Text) => [
  h.div
    .class("flex flex-col gap-1.5 px-0.5")
    .children(
      h.h1.class(title).children(text.strings.ui.castleTitle),
      h.p.class(intro).children(text.strings.ui.castleIntro)
    ),
  ...SeasonCards(h, text),
  RoomCards(h, text)
]

const RoomView = (h: Html.H<CastleMessage>, room: Room, text: Text) => [
  h.div
    .class("flex items-center gap-4 px-0.5")
    .children(
      h.span
        .class(roomBadge, "size-20 small:size-16 shadow-hard-3", RoomTones[room.id].badge)
        .children(Icon(h, room.icon, "size-11")),
      h.div
        .class("flex flex-col gap-1 min-w-0")
        .children(
          h.h1.class(title, "truncate").children(text.strings.rooms[room.id].name),
          h.p.class(intro, "truncate").children(text.strings.rooms[room.id].hint)
        )
    ),
  AppCards(h, room.id, text)
]

export const CastlePage = Html.component({
  name: "CastlePage",
  props: Schema.Struct({ language: LanguageCode, room: Schema.NullOr(RoomId) }),
  model: Schema.Struct({ localOpen: Schema.Boolean }),
  message: CastleMessage,
  events: CastleEvents
}).make({
  init: () => ({ localOpen: false }),
  update: {
    ClickedRoute: ($, { route }) => $.emit(CastleEvents.Opened({ route })),
    OpenedLocal: ($) => $.evolve({ localOpen: true }),
    ClosedLocal: ($) => $.evolve({ localOpen: false })
  },
  view: (h, model) => {
    const text = textFor(h.props.language)
    const room = Rooms.find((candidate) => candidate.id === h.props.room)
    return h.div.children(
      h.main
        .class("flex flex-col gap-5 max-w-[1320px] mx-auto pb-6 pl-(--gutter-left) pr-(--gutter-right)")
        .children(CastleHeader(h, text), room === undefined ? Home(h, text) : RoomView(h, room, text)),
      LocalSheet(h, model.localOpen, text)
    )
  }
})
