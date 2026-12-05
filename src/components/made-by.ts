import type { Html } from "@effect/ui/html"
import { AuthorLinks } from "../constants/brand.ts"
import type { Text } from "../i18n/text.ts"
import { Icon } from "./icon.ts"

const linkIcon = { x: "xLogo", github: "github" } as const

const linkTone = { x: "bg-ink -rotate-8", github: "bg-grape rotate-7" } as const

export const MadeBy = <M>(h: Html.H<M>, text: Text) =>
  h.div.class("flex flex-wrap justify-center gap-x-7 gap-y-3 pt-1.5 w-full").children(
    AuthorLinks.map((link) =>
      h.a
        .key(link.id)
        .class(
          "group flex flex-col items-center gap-2 min-w-12 text-ink font-display text-[1.05rem] leading-tight no-underline"
        )
        .attrs({
          href: link.url,
          target: "_blank",
          rel: "noopener",
          "aria-label": `${text.strings.ui.authorLinks[link.id]}: ${link.label}`
        })
        .children(
          h.span
            .class(
              "grid place-items-center size-17 border-3 border-ink rounded-full shadow-hard text-white outline-4 outline-dashed outline-white -outline-offset-10 transition-transform group-hover:rotate-0 group-active:translate-0.5 group-active:shadow-none motion-reduce:transition-none",
              linkTone[link.id]
            )
            .children(Icon(h, linkIcon[link.id], "size-7.5")),
          h.span.children(link.label)
        )
    )
  )
