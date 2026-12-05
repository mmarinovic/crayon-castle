import type { Html } from "@effect/ui/html"
import type { Children } from "@effect/ui/View"
import { Dialog } from "@effect/ui-kit"
import { Icon } from "../../../components/icon.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"

export interface SheetOptions<M> {
  readonly key: string
  readonly open: boolean
  readonly title: string
  readonly onOpen: M
  readonly onClose: M
}

export const Sheet = <M>(h: Html.H<M>, options: SheetOptions<M>, text: Text, body: Children<M, never>) =>
  Dialog(h, {
    key: options.key,
    props: { open: options.open },
    onEmit: {
      RequestedOpen: () => options.onOpen,
      RequestedClose: () => options.onClose,
      Settled: () => undefined
    },
    view: (dialog) =>
      h.div
        .class(ui.dialogHost)
        .children(
          dialog
            .portal(h.dialog)
            ?.children(
              dialog.backdrop(h.div.class(ui.dialogBackdrop)),
              dialog
                .viewport(h.div.class(ui.dialogViewport))
                .children(
                  dialog
                    .popup(h.div.class(ui.sheet))
                    .children(
                      h.div
                        .class("flex items-center gap-3")
                        .children(
                          dialog.title(h.h2.class(ui.dialogTitle, "mr-auto")).children(options.title),
                          dialog
                            .close(
                              h.button.class(
                                "grid place-items-center flex-none size-12 border-3 border-ink rounded-full bg-card"
                              )
                            )
                            .attr("aria-label", text.strings.ui.close)
                            .children(Icon(h, "close"))
                        ),
                      body
                    )
                )
            )
        )
  })
