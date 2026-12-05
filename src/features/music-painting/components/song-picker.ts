import type { Html } from "@effect/ui/html"
import { Dialog } from "@effect/ui-kit"
import { Icon } from "../../../components/icon.ts"
import { AppConfig } from "../../../config.ts"
import { DegreeTints, instrumentColor, PreviewPaper } from "../../../constants/music-painting.ts"
import { SongIds, Songs } from "../../../constants/music-painting-songs.ts"
import type { SongId } from "../../../constants/music-painting-songs.ts"
import { scaleLanes, songColumns, songMarks } from "../../../engine/music-painting.ts"
import type { Mark } from "../../../engine/music-painting.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import type { Point } from "../../../engine/geometry.ts"
import { memoRecent } from "../../../engine/memo.ts"

const previewWidth = 160
const previewHeight = 100

interface Preview {
  readonly columns: number
  readonly marks: ReadonlyArray<Mark>
}

const cachedPreview = memoRecent(SongIds.length, (song: SongId): Preview => {
  const columns = songColumns(Songs[song], AppConfig.musicPainting.columns)
  return { columns, marks: songMarks(Songs[song], "major", columns) }
})

const SongCardTones: Record<SongId, string> = {
  twinkle: "bg-butter",
  mary: "bg-blush",
  odeToJoy: "bg-baby",
  oldMacdonald: "bg-leaf",
  jingleBells: "bg-cream",
  frereJacques: "bg-snow",
  rowYourBoat: "bg-baby",
  happyBirthday: "bg-blush",
  hotCrossBuns: "bg-butter",
  londonBridge: "bg-leaf"
}

const pathOf = (points: ReadonlyArray<Point>): string =>
  points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"}${(point.x * previewWidth).toFixed(1)} ${(point.y * previewHeight).toFixed(1)}`
    )
    .join(" ")

const SongPreview = <M>(h: Html.H<M>, song: SongId) => {
  const preview = cachedPreview(song)
  const lanes = scaleLanes("major")
  const lane = previewHeight / lanes.length
  const width = Math.min((previewWidth / preview.columns) * 0.85, lane * 0.8)
  return h.svg
    .class("block w-full h-auto")
    .attrs({ viewBox: `0 0 ${previewWidth} ${previewHeight}`, "aria-hidden": "true" })
    .children(
      lanes.map((info, step) =>
        h.rect.key(String(step)).attrs({
          x: "0",
          y: String(previewHeight - (step + 1) * lane),
          width: String(previewWidth),
          height: String(lane + 0.2),
          fill: DegreeTints[info.degree] ?? PreviewPaper
        })
      ),
      preview.marks.map((mark, index) =>
        h.path.key(String(index)).attrs({
          d: pathOf(mark.points),
          fill: "none",
          stroke: instrumentColor(mark.instrument),
          "stroke-width": width.toFixed(2),
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        })
      )
    )
}

export const SongsButton = <M>(h: Html.H<M>, options: { readonly wide: boolean; readonly message: M }, text: Text) => {
  const label = text.strings.games["music-painting"].songs
  return h.button
    .class(
      "flex items-center justify-center gap-2.5 border-3 border-ink rounded-3xl bg-sky text-white shadow-hard-3",
      ui.press,
      options.wide ? "w-full h-16 px-3 font-display text-[1.25rem]" : "flex-none size-14"
    )
    .attrs({ type: "button", "aria-label": label, title: label, "data-songs": "" })
    .on("click", options.message)
    .children(
      h.span
        .class(
          "grid place-items-center flex-none rounded-full bg-white text-sky border-3 border-ink",
          options.wide ? "size-11" : "size-10"
        )
        .children(Icon(h, "music", "size-6")),
      options.wide && h.span.children(label)
    )
}

export const SongChip = <M>(h: Html.H<M>, song: SongId, text: Text) => {
  const strings = text.strings.games["music-painting"]
  return h.div
    .class(
      "absolute left-1/2 top-3 -translate-x-1/2 z-2 flex items-center gap-2 max-w-[86%] py-1 pl-1 pr-3.5 border-3 border-ink rounded-full bg-card shadow-hard-3 pointer-events-none"
    )
    .attrs({ role: "status", "aria-label": `${strings.songNow}: ${strings.songNames[song]}` })
    .children(
      h.span
        .class("grid place-items-center flex-none size-8 rounded-full bg-sky text-white")
        .children(Icon(h, "music", "size-5")),
      h.span.class("font-display text-[1rem] leading-tight truncate").children(strings.songNames[song])
    )
}

const SongCard = <M>(
  h: Html.H<M>,
  options: { readonly song: SongId; readonly index: number; readonly current: boolean; readonly message: M },
  text: Text
) => {
  const name = text.strings.games["music-painting"].songNames[options.song]
  return h.button
    .key(options.song)
    .class(
      "group relative flex flex-col gap-2 p-2 border-3 border-ink rounded-4xl shadow-hard-5 text-left transition-transform duration-150 hover:-translate-y-0.5 active:translate-[3px] active:shadow-hard-2 motion-reduce:transition-none narrow:rounded-3xl narrow:shadow-hard-3",
      options.index % 2 === 0 ? "hover:-rotate-1" : "hover:rotate-1",
      SongCardTones[options.song],
      options.current && "outline-4 outline-offset-2 outline-pink"
    )
    .attrs({ type: "button", "aria-label": name, "aria-pressed": String(options.current), "data-song": options.song })
    .on("click", options.message)
    .children(
      h.span.class("relative block overflow-hidden border-3 border-ink rounded-2xl bg-white").children(
        SongPreview(h, options.song),
        h.span
          .class(
            "absolute right-1.5 bottom-1.5 grid place-items-center size-10 rounded-full border-3 border-ink bg-sun shadow-hard-2 transition-transform duration-150 group-hover:scale-110 motion-reduce:transition-none narrow:size-9"
          )
          .children(
            h.svg
              .class("size-5 ml-0.5")
              .attrs({ viewBox: "0 0 24 24", "aria-hidden": "true" })
              .children(h.path.attrs({ d: "M7 5v14l12-7z", fill: "currentColor" }))
          )
      ),
      h.span
        .class("px-1 pb-0.5 font-display text-[1.15rem] leading-[1.1] text-balance narrow:text-[0.98rem]")
        .children(name)
    )
}

export const SongsSheet = <M>(
  h: Html.H<M>,
  options: {
    readonly open: boolean
    readonly current: SongId | null
    readonly onOpen: M
    readonly onClose: M
    readonly onPick: (song: SongId) => M
  },
  text: Text
) => {
  const strings = text.strings.games["music-painting"]
  return Dialog(h, {
    key: "music-songs",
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
                    .popup(
                      h.div.class(
                        "flex flex-col gap-4 w-full max-w-[980px] max-h-full overflow-auto p-5 border-3 border-ink rounded-5xl bg-bg shadow-hard-8 text-ink narrow:px-3.5 narrow:gap-3",
                        ui.fullOnPhone,
                        ui.hideScrollbar
                      )
                    )
                    .children(
                      h.div
                        .class("flex items-center gap-3")
                        .children(
                          h.span
                            .class(
                              "grid place-items-center flex-none size-13 rounded-full border-3 border-ink bg-sky text-white shadow-hard-3 narrow:size-11"
                            )
                            .children(Icon(h, "music", "size-7")),
                          h.div
                            .class("flex flex-col min-w-0 mr-auto")
                            .children(
                              dialog
                                .title(h.h2.class(ui.dialogTitle, "leading-tight narrow:text-[1.35rem]"))
                                .children(strings.songsTitle),
                              dialog
                                .description(h.p.class("m-0 text-muted text-[0.95rem] leading-snug compact:hidden"))
                                .children(strings.songsBody)
                            ),
                          dialog
                            .close(
                              h.button.class(
                                "grid place-items-center flex-none size-12 border-3 border-ink rounded-full bg-card shadow-hard-2"
                              )
                            )
                            .attr("aria-label", text.strings.ui.close)
                            .children(Icon(h, "close"))
                        ),
                      h.div
                        .class("grid grid-cols-3 gap-4 narrow:grid-cols-2 narrow:gap-3")
                        .children(
                          SongIds.map((song, index) =>
                            SongCard(
                              h,
                              { song, index, current: options.current === song, message: options.onPick(song) },
                              text
                            )
                          )
                        )
                    )
                )
            )
        )
  })
}
