# Instructions for AI agents

Crayon Castle is a coloring game for young children, built with TypeScript, Effect (v4) and Effect UI, bundled by Vite.

## Adding or editing pictures

Pictures are data, not code: one file `pictures/<pack>/<id>.svg` per picture and a `pack.yml` per pack. Never write TypeScript for a picture. Follow [`pictures/README.md`](pictures/README.md) exactly: it has the format and the drawing rules the fill algorithm depends on.

Then check your work:

1. `bun run pictures` validates every file.
2. `bun run check:fill` colors every area with the app's own fill code. It fails when an area can't be filled, spills into a neighbour, or is too thin to tap.
3. Render the SVG and look at it: it must be recognizable and its areas closed. Then `bun run dev`, open the picture and tap-fill a few areas.

## Changing code

- `bun run check` runs typecheck, formatting, tests, the fill check and the build, and must pass.
- No comments in source files. Prettier style: double quotes, no semicolons, width 120.
- Tunable numbers go in `src/config.ts`. Colors go in `src/constants/`.
- Every user-facing text lives in `locales/en.yml`, with translations in the other files there. Add a key to `en.yml` and `hr.yml`, then read it as `text.strings.ui.<key>`; views get `text` from `textFor(preferences.language)`. Use `plural` and `fill` from `src/i18n/text.ts` for numbers and placeholders. Picture and pack names are translated in a block per language in their metadata. `locales/README.md` has the format.
- Style with Tailwind utility classes in the view code. Theme colors, fonts, shadows and custom variants (`tall`, `narrow`, `compact`, `small`) are defined in `src/styles/app.css`. Class strings shared by several components (buttons, cards, dialogs) live in `src/styles/ui.ts`. Don't add new CSS classes.
- Stickers are SVG files in `assets/stickers/`, listed in `src/constants/stickers.ts`.
- File names are kebab-case everywhere. Names inside files keep their normal casing (`StudioPage`, `ArtworkStore`).
- Side effects and anything that can fail are Effect services in `src/services/`, provided through Layers. Pure algorithms in `src/engine/` stay plain, DOM-free functions with tests in `tests/`. The canvas board, its layers, gestures and tools live in `src/board/`. Picture data, filtering and search live in `src/catalog/`. Effect UI queries are in `src/queries/` and commands shared by both pages in `src/commands/`.
- UI is Effect UI. Each page is a component with Schema model, messages, `update` and `view`. Commands live in the component's file. The `@effect/ui` docs ship in `node_modules/@effect/ui/AGENTS.md`.
- `src/generated/` is built from `pictures/` by `bun run pictures`. Never edit it by hand.
