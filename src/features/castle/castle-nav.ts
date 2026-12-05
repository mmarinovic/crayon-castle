import { Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Layer, Schema } from "effect"
import { ClearSavedData, RequestInstall } from "../../commands/app-settings.ts"
import { LanguageCode } from "../../domain/language.ts"
import { textFor } from "../../i18n/text.ts"
import { GetInstallState } from "../../queries/get-install-state.ts"
import { NavEvents, NavMessage, NavPlace, NavSheet } from "./castle-nav-message.ts"
import { BrowseSheet } from "./components/browse-sheet.ts"
import { CastleTabs } from "./components/castle-tabs.ts"
import { MobileBar } from "./components/mobile-bar.ts"
import { ShowBarHandle } from "./components/bar-toggle.ts"
import { grownUpSum, SettingsSheet } from "./components/settings-sheet.ts"
import { CastleAppIds } from "../../domain/castle.ts"

export const CastleNavNoDeps = Html.component({
  name: "CastleNav",
  props: Schema.Struct({
    language: LanguageCode,
    voice: Schema.Boolean,
    bar: Schema.Boolean,
    sound: Schema.Boolean,
    place: Schema.NullOr(NavPlace),
    app: Schema.NullOr(Schema.Literals(CastleAppIds))
  }),
  model: Schema.Struct({
    sheet: Schema.NullOr(NavSheet),
    confirmingClear: Schema.Boolean,
    grownUp: Schema.Boolean,
    asks: Schema.Number
  }),
  message: NavMessage,
  events: NavEvents,
  queries: {
    installState: { query: GetInstallState, args: () => ({}) }
  }
}).make({
  init: () => ({ sheet: null, confirmingClear: false, grownUp: false, asks: 0 }),
  update: {
    ClickedRoute: ($, { route }) => $.evolve({ sheet: null, confirmingClear: false }).emit(NavEvents.Opened({ route })),
    OpenedSheet: ($, { sheet }) =>
      $.evolve({ sheet, confirmingClear: false, asks: sheet === "settings" ? $.model.asks + 1 : $.model.asks }),
    PickedGrownUpAnswer: ($, { answer }) =>
      answer === grownUpSum($.model.asks).answer ? $.evolve({ grownUp: true }) : $.evolve({ asks: $.model.asks + 1 }),
    ClosedSheet: ($) => $.evolve({ sheet: null, confirmingClear: false }),
    PickedLanguage: ($, { language }) => $.emit(NavEvents.RequestedLanguage({ language })),
    ToggledVoice: ($, { voice }) => $.emit(NavEvents.RequestedVoice({ voice })),
    ToggledBar: ($, { bar }) => $.emit(NavEvents.RequestedBar({ bar })),
    ToggledSound: ($, { sound }) => $.emit(NavEvents.RequestedSound({ sound })),
    ClickedInstall: ($) => $.run(RequestInstall.make()),
    ClickedClearAll: ($) => $.evolve({ confirmingClear: true }),
    ClickedConfirmClearAll: ($) => $.run(ClearSavedData.make({}))
  },
  view: (h, model) => {
    const text = textFor(h.props.language)
    return h.div.class("contents").children(
      h.div.class("h-28 print:hidden playing:hidden").attr("aria-hidden", "true"),
      CastleTabs(h, h.props.place, h.props.bar, text),
      MobileBar(h, h.props.place, h.props.bar, text),
      !h.props.bar && ShowBarHandle(h, text),
      BrowseSheet(h, { open: model.sheet === "browse", place: h.props.place, app: h.props.app }, text),
      SettingsSheet(
        h,
        {
          open: model.sheet === "settings",
          voice: h.props.voice,
          sound: h.props.sound,
          canInstall: h.queries.installState._tag === "Success" && h.queries.installState.value === "available",
          confirmingClear: model.confirmingClear,
          grownUp: model.grownUp,
          check: grownUpSum(model.asks)
        },
        text
      )
    )
  }
})

export const CastleNav = CastleNavNoDeps.pipe(
  Component.provide(Layer.mergeAll(GetInstallState.layer, RequestInstall.layer, ClearSavedData.layer))
)
