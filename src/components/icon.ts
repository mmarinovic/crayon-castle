import type { Html } from "@effect/ui/html"
import { ui } from "../styles/ui.ts"

export const IconPaths = {
  back: "M15 5l-7 7 7 7",
  fill: "M4 11l7-7 8 8-7 7z M4 11h15 M20 15c0 0 2 2.6 2 4a2 2 0 0 1-4 0c0-1.4 2-4 2-4z",
  brush: "M14 4l6 6-8 8-6-6z M6 12c-3 1-3 6-4 8 3-1 7-1 8-4",
  sticker: "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z",
  undo: "M9 7L4 12l5 5 M4 12h10a5 5 0 0 1 0 10h-3",
  trash: "M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13",
  soundOn: "M4 9h4l5-4v14l-5-4H4z M16 9a4 4 0 0 1 0 6 M18.5 6.5a8 8 0 0 1 0 11",
  soundOff: "M4 9h4l5-4v14l-5-4H4z M17 9l5 6 M22 9l-5 6",
  check: "M5 12.5l4.5 4.5L19 7",
  download: "M12 4v11 M7 10l5 5 5-5 M5 20h14",
  eraser: "M14 4l6 6-9 9H6l-3-3z M9 9l6 6",
  plus: "M12 5v14 M5 12h14",
  gallery: "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M3 16l5-5 4 4 3-3 6 6",
  search: "M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14z M20 20l-4-4",
  close: "M6 6l12 12 M18 6L6 18",
  printer: "M7 9V4h10v5 M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2 M7 14h10v6H7z",
  github:
    "M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4 M9 18c-4.51 2-5-2-7-2",
  bulb: "M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.6 10.8c.9.7 1.6 1.7 1.6 3.2h4c0-1.5.7-2.5 1.6-3.2A6 6 0 0 0 12 3z",
  globe:
    "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M3 12h18 M12 3c2.4 2.6 3.6 5.6 3.6 9s-1.2 6.4-3.6 9 M12 3c-2.4 2.6-3.6 5.6-3.6 9s1.2 6.4 3.6 9",
  pen: "M4 20l1.2-4.6L16.6 4a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8z M14.5 6l3.5 3.5 M4 20l4.6-1.2",
  pot: "M4 10h16 M5.5 10l1.3 8.2A2 2 0 0 0 8.8 20h6.4a2 2 0 0 0 2-1.8L18.5 10 M9 7c0-1.7 1.3-3 3-3s3 1.3 3 3 M12 4v3",
  more: "M5 12h.01 M12 12h.01 M19 12h.01",
  sparkle: "M12 3v4 M12 17v4 M3 12h4 M17 12h4 M6 6l2.5 2.5 M15.5 15.5L18 18 M6 18l2.5-2.5 M15.5 8.5L18 6"
} as const

export type IconName = keyof typeof IconPaths

export const Icon = <M>(h: Html.H<M>, name: IconName, size: string = ui.icon) =>
  h.svg
    .attrs({
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "2.4",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true"
    })
    .class(size)
    .children(h.path.attr("d", IconPaths[name]))
