import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import type { Text } from "../../../i18n/text.ts"
import { button } from "../../../styles/ui.ts"
import { ColoringBookMessage } from "../coloring-book-message.ts"
import type { BookStep } from "../coloring-book-message.ts"

const Steps: ReadonlyArray<{ readonly step: BookStep; readonly icon: IconName }> = [
  { step: "pages", icon: "grid" },
  { step: "cover", icon: "book" },
  { step: "print", icon: "printer" }
]

export const StepBar = (h: Html.H<ColoringBookMessage>, current: BookStep, ready: boolean, text: Text) => {
  const strings = text.strings.games["coloring-book"]
  const labels: Record<BookStep, string> = {
    pages: strings.stepPages,
    cover: strings.stepCover,
    print: strings.stepPrint
  }
  return h.nav
    .class("flex items-center gap-2 compact:justify-between")
    .attr("aria-label", strings.steps)
    .children(
      h.button
        .class(button("plain", "gap-2"), "min-h-14 px-4 text-[1.05rem] mr-auto compact:mr-0")
        .attrs({ type: "button", "aria-label": strings.myBooks, title: strings.myBooks })
        .on("click", ColoringBookMessage.ClickedMyBooks())
        .children(Icon(h, "book"), h.span.class("narrow:sr-only").children(strings.myBooks)),
      Steps.map(({ step, icon }, index) =>
        h.button
          .key(step)
          .class(
            button(step === current ? "primary" : "plain", "gap-2"),
            "min-h-14 px-4 text-[1.05rem] disabled:opacity-40 compact:px-2.5"
          )
          .attrs({ type: "button", "aria-current": step === current ? "step" : "false" })
          .disabled(step !== "pages" && !ready)
          .on("click", ColoringBookMessage.ClickedStep({ step }))
          .children(
            h.span
              .class(
                "grid place-items-center size-7 border-2 border-ink rounded-full bg-card text-ink font-display text-[0.95rem]"
              )
              .children(String(index + 1)),
            Icon(h, icon),
            h.span.class("compact:sr-only").children(labels[step])
          )
      ),
      h.span.class("ml-auto w-[150px] narrow:hidden").attr("aria-hidden", "true")
    )
}
