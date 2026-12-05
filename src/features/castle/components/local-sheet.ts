import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import { MadeBy } from "../../../components/made-by.ts"
import type { Text } from "../../../i18n/text.ts"
import { CastleMessage } from "../castle-message.ts"
import { Sheet } from "./sheet.ts"

const PromiseItem = (h: Html.H<CastleMessage>, icon: IconName, tone: string, title: string, body: string) =>
  h.li
    .class("flex items-start gap-3 p-3.5 border-3 border-ink rounded-2xl bg-card")
    .children(
      h.span
        .class("grid place-items-center flex-none size-12 border-3 border-ink rounded-xl", tone)
        .children(Icon(h, icon, "size-7")),
      h.span
        .class("flex flex-col gap-0.5")
        .children(
          h.strong.class("font-display text-[1.15rem] leading-tight").children(title),
          h.span.class("text-muted leading-snug").children(body)
        )
    )

export const LocalSheet = (h: Html.H<CastleMessage>, open: boolean, text: Text) => {
  const ui = text.strings.ui
  return Sheet(
    h,
    {
      key: "sheet-local",
      open,
      title: ui.localTitle,
      onOpen: CastleMessage.OpenedLocal(),
      onClose: CastleMessage.ClosedLocal()
    },
    text,
    [
      h.p.class("m-0 text-muted leading-normal").children(ui.localIntro),
      h.ul
        .class("m-0 p-0 list-none grid grid-cols-2 narrow:grid-cols-1 gap-2.5")
        .children(
          PromiseItem(h, "players", "bg-blush", ui.localTogether, ui.localTogetherBody),
          PromiseItem(h, "heart", "bg-pink text-white", ui.localFree, ui.localFreeBody),
          PromiseItem(h, "shield", "bg-mint", ui.localNoAccounts, ui.localNoAccountsBody),
          PromiseItem(h, "close", "bg-sun", ui.localNoTracking, ui.localNoTrackingBody),
          PromiseItem(h, "castle", "bg-sky text-white", ui.localOnDevice, ui.localOnDeviceBody),
          PromiseItem(h, "github", "bg-grape text-white", ui.localOpenSource, ui.localOpenSourceBody)
        ),
      MadeBy(h, text)
    ]
  )
}
