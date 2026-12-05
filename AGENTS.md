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
- Tunable numbers go in `src/config.ts`. Colors go in `src/constants/`, and the brand colors (`Ink`, `BrandPink`, `BrandSky`, `BrandSun`, `BrandMint`, `BrandGrape`) are named once in `src/constants/brand.ts`.
- Every user-facing text lives in `locales/en.yml`, with translations in the other files there. Add a key to `en.yml` and `hr.yml`, then read it as `text.strings.ui.<key>`; views get `text` from `textFor(preferences.language)`. Use `plural` and `fill` from `src/i18n/text.ts` for numbers and placeholders. Picture and pack names are translated in a block per language in their metadata. `locales/README.md` has the format.
- Style with Tailwind utility classes in the view code. Theme colors, fonts, shadows and custom variants (`tall`, `narrow`, `compact`, `small`) are defined in `src/styles/app.css`. Class strings shared by several components (buttons, cards, dialogs) live in `src/styles/ui.ts`. Don't add new CSS classes.
- Stickers are SVG files in `assets/stickers/`, listed in `src/constants/stickers.ts`.
- File names are kebab-case everywhere. Names inside files keep their normal casing (`StudioPage`, `ArtworkStore`).
- Side effects and anything that can fail are Effect services in `src/services/`, provided through Layers. Pure algorithms in `src/engine/` stay plain, DOM-free functions with tests in `tests/`; helpers shared by tests (`near`, `runWithMemoryStore`) are in `tests/helpers.ts`. Shared pure helpers live there too: `random.ts` (the one seeded random and shuffle), `oklab.ts` (color math), `geometry.ts` (points, polygons, stars, hearts, path length) and `staircase.ts` (the staircase step and round judges) and `level-session.ts` (every game's level and age: a `Ladder` in `src/config.ts`, and `sessionLevel`, `sessionBand`, `pickAge` and `finishRound` over the `LevelSession` a page spreads into its model with `LevelSessionFields` from `src/components/game-kit/level-session.ts`; save with `markLevel` and `markLevelUp`, and send the one age message `PickedAge({ band })`). Every canvas or SVG board, its layers, tools and drag gestures (`src/board/gestures/`) live in `src/board/`. Picture data, filtering and search live in `src/catalog/`. Effect UI queries are in `src/queries/` and commands shared by several pages in `src/commands/` (`save-artwork.ts` saves to the gallery and exports files). Small browser helpers such as the reduced motion check and fresh gallery ids are in `src/platform/`.
- A feature folder in `src/features/<game>/` holds only that game's page, messages and components: `<game>-page.ts` wires the model, `update`, the page's own Commands and a thin `view` that composes components; `<game>-message.ts` holds the Schema model and messages that components and page tests import; `components/` holds the view pieces. Game rules (dealing, scoring, hit tests, reach and win checks) are plain functions in `src/engine/<game>.ts` with tests in `tests/<game>.test.ts`, and their numbers live in the game's block of `src/config.ts`. Anything two games share goes in `src/components/game-kit/` or one of the shared folders above. Use its one piece per job: `PanelLayout` (stage with a side panel) or `RailLayout` (stage with a button rail), `FinishCard` for every finished or celebration card, `LevelMeter` for the level and `RoundDots` for round progress (add a look rather than a local copy), plus the age chip, motion, session cards and kits. Repeated surfaces (`ui.panel`, `ui.tray`, `ui.popup`, `ui.strip`, `ui.tile`, `ui.statusBar`) are in `src/styles/ui.ts`, and radii use the theme scale (`rounded-2xl` 16px to `rounded-5xl` 28px), not arbitrary values. No feature imports another feature, and only `app.ts`, `game-pages.ts` and `main.ts` import features; `tests/feature-boundaries.test.ts` enforces this. Age bands are the `AgeBand` type in `src/domain/age-band.ts`.
- UI is Effect UI. Each page is a component with Schema model, messages, `update` and `view`. Commands live in the component's file. The `@effect/ui` docs ship in `node_modules/@effect/ui/AGENTS.md`.
- `init`, `update` and `view` are pure: no `Math.random`, clocks or DOM reads. A page that deals random puzzles keeps a `seed` in its Model, starts it at `0`, runs `rollSeed(XMessage.CompletedRollSeed)` from `src/commands/roll-seed.ts` in `init`, starts a fresh round from the rolled seed in `CompletedRollSeed`, and derives every later seed with `nextSeed($.model.seed)` from `src/engine/random.ts`.
- Page tests are Stories in `tests/pages/`, one file per page: roll a fixed seed with `rolled(seed)`, play rounds with the engine's own functions, and settle every Command. `runStory`, `rolled` and `quietPreferences` are in `tests/helpers.ts`.
- `src/generated/` is built from `pictures/` by `bun run pictures`. Never edit it by hand.
