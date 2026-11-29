import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { PackCovers } from "../../../catalog/packs.ts"
import type { Picture } from "../../../domain/picture.ts"
import type { ThemeFilter } from "../../../domain/preferences.ts"
import { coverUrl } from "../../../catalog/pictures.ts"
import type { LibraryMessage } from "../library-message.ts"

const iconBackground = (theme: ThemeFilter): string =>
  theme === "mine" ? "bg-blush" : theme === "custom" ? "bg-baby" : "bg-sun"

const FilterIcons = { all: "gallery", mine: "brush", custom: "plus" } as const

const isFilter = (theme: ThemeFilter): theme is keyof typeof FilterIcons => theme in FilterIcons

export const coverFor = (theme: ThemeFilter, pictures: ReadonlyArray<Picture>): Picture | undefined => {
  const inPack = pictures.filter((picture) => picture.theme === theme)
  const named = theme === "all" || theme === "mine" ? undefined : PackCovers[theme]
  return inPack.find((picture) => picture.id === named) ?? inPack[0]
}

export const PackArt = (
  h: Html.H<LibraryMessage>,
  theme: ThemeFilter,
  pictures: ReadonlyArray<Picture>,
  look: { readonly frame: string; readonly icon: string }
) => {
  const cover = isFilter(theme) ? undefined : coverFor(theme, pictures)
  return h.span
    .class(
      "flex-none grid place-items-center overflow-hidden border-ink rounded-full text-ink",
      look.frame,
      cover === undefined ? iconBackground(theme) : "bg-white"
    )
    .children(
      cover === undefined
        ? Icon(h, isFilter(theme) ? FilterIcons[theme] : "sparkle", look.icon)
        : h.img.class("block size-[88%]").attrs({ src: coverUrl(cover), alt: "", loading: "lazy", decoding: "async" })
    )
}
