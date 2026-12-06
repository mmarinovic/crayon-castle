import { Command, Component } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Layer, Schema } from "effect"
import { GameProgressLayer, markLevel, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
import { Icon } from "../../components/icon.ts"
import { AppConfig } from "../../config.ts"
import { QuiltLevels, QuiltSpools } from "../../constants/neighbor-quilt.ts"
import { Preferences } from "../../domain/preferences.ts"
import { ui } from "../../styles/ui.ts"
import {
  finishRound,
  newLevelSession,
  pickAge,
  sessionBand,
  sessionLevel,
  startSession
} from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { generateQuilt, isClashing, isSewn, quiltHint, startColors } from "../../engine/neighbor-quilt.ts"
import type { Quilt } from "../../engine/neighbor-quilt.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { LoomChimes } from "../../services/loom-weaver-chimes.ts"
import { PlayRail, RailButton, RailDivider, RailLayout, stageArea } from "../../components/game-kit/rail-layout.ts"
import { BrainBar, crayonName, IntroChip } from "../../components/game-kit/brain-bar.ts"
import { animate } from "../../components/game-kit/motion.ts"
import { QuiltView, spoolInk } from "./components/quilt-board.ts"
import { SpoolTray } from "./components/spool-tray.ts"
import { NeighborQuiltEvents, NeighborQuiltMessage, NeighborQuiltModel } from "./neighbor-quilt-message.ts"
import type { NeighborQuiltMessage as Message, SewnQuilt } from "./neighbor-quilt-message.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed, seededRandom } from "../../engine/random.ts"
import { SoundRailButton, requestSound } from "../../components/game-kit/sound-toggle.ts"
import { BigButton } from "../../components/game-kit/play-controls.ts"
import { memoRecent } from "../../engine/memo.ts"

const Game = "neighbor-quilt" as const
const Config = AppConfig.neighborQuilt
const ladder = Config.ladder

class BuzzQuilt extends Command.Service<BuzzQuilt>()("quilt/BuzzQuilt", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const chimes = yield* LoomChimes
      return () => chimes.buzz
    })
  )
}

class ZipQuilt extends Command.Service<ZipQuilt>()("quilt/ZipQuilt", { args: { count: Schema.Number } }) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const chimes = yield* LoomChimes
      return ({ count }) => chimes.zip(count)
    })
  )
}

const quiltFor = memoRecent(Config.quiltsPerSession + 1, (level: number, seed: number): Quilt =>
  generateQuilt(QuiltLevels[level - 1] ?? QuiltLevels[0], seededRandom(seed))
)

const freshQuilt = (level: number, seed: number) => {
  const quilt = quiltFor(level, seed)
  const colors = startColors(quilt)
  return {
    seed,
    colors,
    spool: 0,
    mistakes: 0,
    hint: level <= Config.showHintUpTo ? quiltHint(quilt, colors) : null,
    sewn: false,
    wiggled: null,
    wiggles: 0,
    stitched: null,
    stitches: 0
  }
}

const freshAlbum = (level: number, seed: number) => ({
  nextLevel: null,
  roundIndex: 0,
  finished: false,
  album: [],
  ...freshQuilt(level, seed)
})

const spoolName = (text: Text, spool: number): string => crayonName(text, QuiltSpools[spool]?.id ?? "")

const Board = (h: Html.H<Message>, model: NeighborQuiltModel, quilt: Quilt, text: Text) => {
  const strings = text.strings.games[Game]
  const ratio = quilt.columns / quilt.rows
  return h.div.class("relative flex-1 min-h-0 min-w-0 w-full grid place-items-center @container-size").children(
    h.div
      .key(`board-${model.seed}`)
      .style({ width: `min(calc(100cqw - 12px), calc((100cqh - 12px) * ${ratio.toFixed(3)}), 1000px)` })
      .onMount(animate("rise"))
      .children(
        QuiltView(h, {
          quilt,
          colors: model.colors,
          hint: model.sewn ? null : model.hint,
          wiggled: model.wiggled,
          wiggles: model.wiggles,
          stitched: model.stitched,
          stitches: model.stitches,
          sewn: model.sewn,
          onPatch: (patch) => NeighborQuiltMessage.PickedPatch({ patch }),
          label: strings.board,
          patchLabel: (patch) => {
            const color = model.colors[patch]
            const name = color === null || color === undefined ? null : spoolName(text, color)
            return quilt.given[patch] !== null && name !== null
              ? fill(strings.pinned, { number: patch + 1, color: name })
              : name === null
                ? fill(strings.patch, { number: patch + 1 })
                : fill(strings.patchColored, { number: patch + 1, color: name })
          }
        })
      )
  )
}

const SewnCard = (h: Html.H<Message>, text: Text) => {
  const strings = text.strings.games[Game]
  return h.div
    .key("sewn-card")
    .class(
      "self-center order-first flex flex-col items-center justify-center gap-3 px-4 py-4 border-3 border-ink rounded-4xl bg-butter shadow-hard tall:order-none tall:self-auto tall:flex-row tall:flex-wrap tall:gap-x-5 tall:gap-y-2 tall:py-2.5 compact:py-2"
    )
    .onMount(animate("rise"))
    .attr("role", "status")
    .children(
      h.p
        .class("m-0 flex items-center gap-2 font-display text-[1.6rem] leading-tight compact:text-[1.3rem]")
        .children(Icon(h, "sparkle", "size-7 text-pink"), strings.sewn),
      h.button
        .class(
          "inline-flex items-center gap-2 min-h-16 px-6 border-3 border-ink rounded-3xl bg-sky text-white font-display text-[1.4rem] shadow-hard outline-4 outline-offset-3 outline-sun transition-transform duration-120 active:translate-0.5 active:shadow-press motion-reduce:transition-none compact:min-h-14 compact:text-[1.2rem]"
        )
        .attrs({ type: "button" })
        .on("click", NeighborQuiltMessage.ClickedNext())
        .children(strings.next, Icon(h, "play", "size-7"))
    )
}

const Thumb = (h: Html.H<Message>, item: SewnQuilt, index: number, text: Text) => {
  const quilt = quiltFor(item.level, item.seed)
  return h.div
    .key(`thumb-${index}`)
    .class("w-[clamp(64px,16cqmin,120px)]")
    .onMount(animate("rise", 160 + index * 140))
    .children(
      QuiltView(h, {
        quilt,
        colors: item.colors,
        hint: null,
        wiggled: null,
        wiggles: 0,
        stitched: null,
        stitches: 0,
        sewn: false,
        onPatch: null,
        label: text.strings.games[Game].board,
        patchLabel: () => ""
      })
    )
}

const Finished = (h: Html.H<Message>, model: NeighborQuiltModel, text: Text) => {
  const strings = text.strings.games[Game]
  const last = model.album.at(-1)
  return h.div.class("flex flex-col min-h-0 flex-1 gap-3 compact:gap-2").children(
    h.div
      .class("relative flex-1 min-h-0 w-full flex flex-col items-center justify-center gap-3 @container-size")
      .children(
        last !== undefined &&
          h.div.class("w-[min(calc(100cqw-12px),calc(100cqh-150px),460px)]").children(
            QuiltView(h, {
              quilt: quiltFor(last.level, last.seed),
              colors: last.colors,
              hint: null,
              wiggled: null,
              wiggles: 0,
              stitched: null,
              stitches: 0,
              sewn: true,
              onPatch: null,
              label: strings.finished,
              patchLabel: () => ""
            })
          ),
        h.div
          .class("flex flex-wrap justify-center gap-3")
          .children(model.album.map((item, index) => Thumb(h, item, index, text)))
      ),
    h.div
      .key("finished-card")
      .class(`flex flex-col items-center gap-3 px-4 py-3 ${ui.panel} compact:gap-2 compact:py-2.5`)
      .onMount(animate("rise", 200))
      .attr("role", "status")
      .children(
        h.p
          .class(
            "m-0 flex items-center gap-2 font-display text-[1.7rem] leading-tight text-center compact:text-[1.3rem]"
          )
          .children(Icon(h, "sparkle", "size-8 text-sun"), strings.finished, Icon(h, "sparkle", "size-8 text-sun")),
        h.div.class("flex flex-wrap justify-center gap-3 compact:gap-2").children(
          BigButton(h, {
            icon: "quilt",
            label: strings.again,
            message: NeighborQuiltMessage.ClickedAgain(),
            tone: "primary"
          }),
          BigButton(h, {
            icon: "check",
            label: strings.done,
            message: NeighborQuiltMessage.ClickedDone(),
            tone: "done"
          })
        )
      )
  )
}

const Playing = (h: Html.H<Message>, model: NeighborQuiltModel, quilt: Quilt, text: Text) => {
  const strings = text.strings.games[Game]
  const clashing = model.colors.some((_, patch) => isClashing(quilt, model.colors, patch))
  const chip = quilt.links.length > 0 && !clashing ? strings.linked : clashing ? strings.clash : strings.intro
  return h.div.class("flex flex-col min-h-0 flex-1 gap-3 compact:gap-2").children(
    IntroChip(h, quilt.links.length > 0 && !clashing ? "heart" : "quilt", chip),
    h.div.class("flex-1 min-h-0 flex gap-3 tall:flex-col tall:gap-2").children(
      Board(h, model, quilt, text),
      model.sewn
        ? SewnCard(h, text)
        : SpoolTray(h, {
            spools: quilt.spools,
            selected: model.spool,
            hinted: model.hint?.color ?? null,
            onPick: (spool) => NeighborQuiltMessage.PickedSpool({ spool }),
            label: strings.spools,
            spoolName: (spool) => spoolName(text, spool)
          })
    )
  )
}

export const NeighborQuiltPageNoDeps = Html.component({
  name: "NeighborQuiltPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: NeighborQuiltModel,
  message: NeighborQuiltMessage,
  events: NeighborQuiltEvents,
  queries: {
    progress: {
      query: ListGameProgress,
      args: () => ({ game: Game }),
      onChange: () => NeighborQuiltMessage.LoadedProgress()
    }
  },
  restore: (model) => ({ ...model, wiggled: null, wiggles: 0, stitched: null, stitches: 0 })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      ...freshAlbum(sessionLevel(newLevelSession, [], ladder), 0)
    }).run(rollSeed(NeighborQuiltMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) =>
      $.evolve(freshQuilt(sessionLevel($.model, savedMarks($.queries.progress), ladder), seed)),
    LoadedProgress: ($) => {
      if ($.model.level !== null) {
        return $.model
      }
      const session = startSession($.model, savedMarks($.queries.progress), ladder)
      return $.evolve({ ...session, ...freshQuilt(session.level, $.model.seed) })
    },
    ClickedDone: ($) => $.emit(NeighborQuiltEvents.RequestedBack()),
    PickedSpool: ($, { spool }) => {
      const step = $.evolve({ level: sessionLevel($.model, savedMarks($.queries.progress), ladder), spool })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    PickedPatch: ($, { patch }) => {
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const quilt = quiltFor(level, $.model.seed)
      const sound = $.props.preferences.sound
      if ($.model.sewn || $.model.finished) {
        return $.model
      }
      if (quilt.given[patch] !== null && quilt.given[patch] !== undefined) {
        return $.evolve({ level, wiggled: patch, wiggles: (count) => count + 1 })
      }
      const same = $.model.colors[patch] === $.model.spool
      const colors = $.model.colors.map((color, index) => (index === patch ? (same ? null : $.model.spool) : color))
      if (same) {
        const step = $.evolve({ level, colors, stitched: null })
        return step.run(...cueIf(sound, "pop"))
      }
      if (isClashing(quilt, colors, patch)) {
        const step = $.evolve({
          level,
          colors,
          hint: null,
          mistakes: (count) => count + 1,
          wiggled: patch,
          wiggles: (count) => count + 1,
          stitched: null
        })
        return sound ? step.run(BuzzQuilt.make()) : step
      }
      const closed = (quilt.neighbors[patch] ?? []).filter((other) => colors[other] !== null).length
      if (!isSewn(quilt, colors)) {
        const step = $.evolve({
          level,
          colors,
          hint: (hint) => (hint?.patch === patch ? null : hint),
          stitched: patch,
          stitches: (count) => count + 1
        })
        return sound ? step.run(closed > 0 ? ZipQuilt.make({ count: closed * 3 }) : PlayCue.make({ cue: "pop" })) : step
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const step = $.evolve({
        level,
        colors,
        hint: null,
        sewn: true,
        stitched: patch,
        stitches: (count) => count + 1,
        band: played.session.band,
        wins: played.session.wins,
        struggles: played.session.struggles,
        nextLevel: played.session.level,
        album: (album) => [...album, { level, seed: $.model.seed, colors }]
      }).run(markLevel(Game, level), ...markLevelUp(Game, played))
      return sound ? step.run(ZipQuilt.make({ count: 14 })).run(PlayCue.make({ cue: "fanfare" })) : step
    },
    ClickedHint: ($) => {
      const level = sessionLevel($.model, savedMarks($.queries.progress), ladder)
      const quilt = quiltFor(level, $.model.seed)
      if ($.model.sewn || $.model.finished) {
        return $.model
      }
      const hint = quiltHint(quilt, $.model.colors)
      const step = $.evolve({
        level,
        hint,
        spool: hint?.color ?? $.model.spool,
        mistakes: (count) => count + Config.hintCost
      })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedFresh: ($) => {
      const level = sessionLevel($.model, savedMarks($.queries.progress), ladder)
      const step = $.evolve({ level, ...freshQuilt(level, nextSeed($.model.seed)) })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedClear: ($) => {
      const level = sessionLevel($.model, savedMarks($.queries.progress), ladder)
      const step = $.evolve({ level, ...freshQuilt(level, $.model.seed), mistakes: $.model.mistakes })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedNext: ($) => {
      const level = $.model.nextLevel ?? sessionLevel($.model, savedMarks($.queries.progress), ladder)
      if ($.model.roundIndex + 1 >= Config.quiltsPerSession) {
        const step = $.evolve({ level, nextLevel: null, finished: true })
        const cheered = step.run(...cueIf($.props.preferences.sound, "fanfare"))
        return cheered.run(Celebrate.make({}))
      }
      const step = $.evolve({
        level,
        nextLevel: null,
        roundIndex: (index) => index + 1,
        ...freshQuilt(level, nextSeed($.model.seed))
      })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedAgain: ($) => {
      const level = sessionLevel($.model, savedMarks($.queries.progress), ladder)
      const step = $.evolve({ level, ...freshAlbum(level, nextSeed($.model.seed)) })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      const step = $.evolve({ ...session, ...freshAlbum(session.level, nextSeed($.model.seed)) })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ToggledSound: requestSound(NeighborQuiltEvents.RequestedPreferences)
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games[Game]
    const saved = savedMarks(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const quilt = quiltFor(level, model.seed)
    const sound = h.props.preferences.sound
    const beads = Array.from({ length: Config.quiltsPerSession }, (_, index) => {
      const item = model.album[index]
      return item === undefined ? null : spoolInk(item.colors[0] ?? 0)
    })
    return RailLayout(h).children(
      h.div.class("[grid-area:head] min-w-0").children(
        GameHeader(h, {
          text,
          title: text.strings.apps[Game].name,
          speak: { text: text.strings.games[Game].intro, preferences: h.props.preferences }
        })
      ),
      h.div.class(stageArea, "flex flex-col gap-3 compact:gap-2").children(
        BrainBar(h, {
          band: sessionBand(model, saved, ladder),
          ageLabel: strings.age,
          bandLabel: (band) => fill(strings.ageBand, { band }),
          onAge: (band) => NeighborQuiltMessage.PickedAge({ band }),
          beads,
          current: model.finished ? -1 : model.roundIndex,
          beadsLabel: fill(strings.round, {
            done: Math.min(model.album.length, Config.quiltsPerSession),
            total: Config.quiltsPerSession
          }),
          level,
          levelLabel: fill(strings.level, { level })
        }),
        model.finished ? Finished(h, model, text) : Playing(h, model, quilt, text)
      ),
      PlayRail(h).children(
        RailButton(h, {
          icon: "bulb",
          label: strings.hint,
          message: NeighborQuiltMessage.ClickedHint(),
          disabled: model.finished || model.sewn,
          pressed: model.hint !== null
        }),
        RailButton(h, {
          icon: "undo",
          label: text.strings.ui.startOver,
          message: NeighborQuiltMessage.ClickedClear(),
          disabled: model.finished || model.sewn
        }),
        RailButton(h, {
          icon: "shuffle",
          label: strings.fresh,
          message: NeighborQuiltMessage.ClickedFresh(),
          disabled: model.finished || model.sewn
        }),
        RailDivider(h),
        SoundRailButton(h, { sound, text, toggled: NeighborQuiltMessage.ToggledSound })
      )
    )
  }
})

export const NeighborQuiltPage = NeighborQuiltPageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      PlayCue.layer,
      GameProgressLayer,
      Layer.mergeAll(BuzzQuilt.layer, ZipQuilt.layer).pipe(Layer.provide(LoomChimes.layerWebAudio))
    )
  )
)
